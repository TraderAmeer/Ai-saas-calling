const mongoose = require('mongoose');

const latencyPercentilesSchema = new mongoose.Schema(
  {
    p50_ms: { type: Number, required: true },
    p90_ms: { type: Number, required: true },
    p95_ms: { type: Number, required: true },
    p99_ms: { type: Number, required: true },
    mean_ms: { type: Number, required: true },
    max_ms: { type: Number, required: true },
  },
  { _id: false }
);

const concurrencyResultSchema = new mongoose.Schema(
  {
    concurrency: { type: Number, required: true },
    ttft: { type: latencyPercentilesSchema, required: true },
    tokens_per_sec_per_stream: { type: Number, required: true },
    aggregate_tokens_per_sec: { type: Number, required: true },
    queue_latency_p95_ms: { type: Number, required: true },
    vram_peak_gb: { type: Number, required: true },
    kv_cache_peak_percent: { type: Number, required: true },
    adapter_switch_ms: { type: Number, required: true },
    total_requests: { type: Number, required: true },
    successful_requests: { type: Number, required: true },
    failed_requests: { type: Number, default: 0 },
    timeouts: { type: Number, default: 0 },
    meets_voice_slo: { type: Boolean, required: true },
  },
  { _id: false }
);

const benchmarkReportSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    benchmarkId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    modelAlias: {
      type: String,
      required: true,
      enum: ['vocalis-7b-instruct', 'vocalis-3b-fast', 'vocalis-1.5b-edge'],
      index: true,
    },
    quantization: {
      type: String,
      default: 'awq-4bit',
    },
    hardware: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    concurrencyResults: [concurrencyResultSchema],
    certifiedCapacityCalls: {
      type: Number,
      required: true,
      default: 0,
    },
    sloComplianceStatus: {
      type: String,
      enum: ['CERTIFIED_PASSED', 'DEGRADED', 'UNSATISFIED'],
      required: true,
      default: 'DEGRADED',
    },
    summaryMarkdown: {
      type: String,
      required: true,
    },
    executedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

benchmarkReportSchema.index({ organizationId: 1, modelAlias: 1, timestamp: -1 });

module.exports = mongoose.model('BenchmarkReport', benchmarkReportSchema);
