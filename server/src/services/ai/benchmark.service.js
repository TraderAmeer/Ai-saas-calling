const BenchmarkReport = require('../../models/BenchmarkReport');
const SelfHostedLLMProvider = require('./providers/selfhosted.provider');
const AppError = require('../../utils/AppError');
const logger = require('../../utils/logger');

const selfHostedProvider = new SelfHostedLLMProvider();

class BenchmarkService {
  /**
   * Dispatches and stores an empirical GPU benchmark run
   */
  async executeBenchmark({
    organizationId,
    userId,
    modelAlias = 'vocalis-7b-instruct',
    concurrencyLevels = [1, 5, 10, 20],
  }) {
    const baseUrl = selfHostedProvider.baseUrl;
    const path = '/v1/benchmark/run';
    const payload = {
      model_alias: modelAlias,
      concurrency_levels: concurrencyLevels,
    };

    const headers = selfHostedProvider.createInternalAuthHeaders({
      method: 'POST',
      path,
      body: payload,
      organizationId: organizationId.toString(),
    });

    try {
      const response = await fetch(`${baseUrl}${path}`, {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new AppError(`Python benchmark execution failed: ${errText}`, response.status, 'BENCHMARK_ERROR');
      }

      const result = await response.json();

      // Persist immutable certified benchmark report in database
      const report = await BenchmarkReport.create({
        organizationId,
        benchmarkId: result.benchmark_id,
        modelAlias: result.model_alias || modelAlias,
        quantization: result.quantization || 'awq-4bit',
        hardware: result.hardware || {},
        concurrencyResults: (result.concurrency_results || []).map((r) => ({
          concurrency: r.concurrency,
          ttft: r.ttft,
          tokens_per_sec_per_stream: r.tokens_per_sec_per_stream,
          aggregate_tokens_per_sec: r.aggregate_tokens_per_sec,
          queue_latency_p95_ms: r.queue_latency_p95_ms,
          vram_peak_gb: r.vram_peak_gb,
          kv_cache_peak_percent: r.kv_cache_peak_percent,
          adapter_switch_ms: r.adapter_switch_ms,
          total_requests: r.total_requests,
          successful_requests: r.successful_requests,
          failed_requests: r.failed_requests,
          timeouts: r.timeouts,
          meets_voice_slo: r.meets_voice_slo,
        })),
        certifiedCapacityCalls: result.certified_capacity_calls || 0,
        sloComplianceStatus: result.slo_compliance_status || 'DEGRADED',
        summaryMarkdown: result.summary_markdown || '',
        executedBy: userId,
        timestamp: new Date(result.timestamp || Date.now()),
      });

      logger.info(
        `[BenchmarkService] Benchmark ${report.benchmarkId} completed. Certified Capacity: ${report.certifiedCapacityCalls} calls`
      );

      return report;
    } catch (err) {
      if (err instanceof AppError) throw err;
      logger.error(`[BenchmarkService] Failed to run benchmark: ${err.message}`);
      throw new AppError(`Unable to reach AI Engine benchmark runner: ${err.message}`, 502, 'AI_ENGINE_COMMUNICATION_ERROR');
    }
  }

  /**
   * Fetches latest benchmark reports with pagination
   */
  async getBenchmarkReports({ organizationId, modelAlias, limit = 10 }) {
    const query = { organizationId };
    if (modelAlias) query.modelAlias = modelAlias;

    return BenchmarkReport.find(query)
      .sort({ timestamp: -1 })
      .limit(Number(limit))
      .lean();
  }

  /**
   * Fetches a specific benchmark report by ID
   */
  async getBenchmarkById({ organizationId, benchmarkId }) {
    const report = await BenchmarkReport.findOne({ organizationId, benchmarkId }).lean();
    if (!report) {
      throw new AppError(`Benchmark report '${benchmarkId}' not found`, 404, 'NOT_FOUND');
    }
    return report;
  }

  /**
   * Returns current certified capacity summary
   */
  async getCertifiedCapacity({ organizationId, modelAlias = 'vocalis-7b-instruct' }) {
    const latest = await BenchmarkReport.findOne({ organizationId, modelAlias })
      .sort({ timestamp: -1 })
      .lean();

    if (!latest) {
      return {
        modelAlias,
        certifiedCapacityCalls: 0,
        status: 'UNCERTIFIED',
        message: 'No empirical benchmark executed for this tier yet.',
      };
    }

    return {
      modelAlias: latest.modelAlias,
      certifiedCapacityCalls: latest.certifiedCapacityCalls,
      status: latest.sloComplianceStatus,
      latestBenchmarkId: latest.benchmarkId,
      timestamp: latest.timestamp,
      concurrencyResults: latest.concurrencyResults,
    };
  }
}

module.exports = new BenchmarkService();
