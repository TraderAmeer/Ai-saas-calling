const SelfHostedLLMProvider = require('../providers/selfhosted.provider');
const LocalMockLLMProvider = require('../providers/local.mock.provider');
const { getModelInfo } = require('../model.registry');
const { calculateCost } = require('../pricing.service');
const { circuitBreaker } = require('./circuit.breaker');
const LLMExecutionAttempt = require('../../../models/LLMExecutionAttempt');
const AppError = require('../../../utils/AppError');
const logger = require('../../../utils/logger');

// Provider singletons (Self-Hosted Primary + Local Mock for Test/CI)
const providers = {
  selfhosted: new SelfHostedLLMProvider(),
  mock: new LocalMockLLMProvider(),
};

const getProviderInstance = (providerName) => {
  const norm = (providerName || 'selfhosted').toLowerCase().trim();
  const found = providers[norm];
  if (!found) {
    throw new AppError(
      `Unsupported LLM provider: ${providerName}. Only self-hosted Vocalis AI engine is allowed in production.`,
      400,
      'UNSUPPORTED_PROVIDER'
    );
  }
  return found;
};

/**
 * Executes with a timeout promise wrapper
 */
const withTimeout = (promise, timeoutMs = 25000, errorMsg = 'Self-Hosted AI engine request timed out') => {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new AppError(errorMsg, 504, 'GATEWAY_TIMEOUT');
      reject(err);
    }, timeoutMs);

    promise
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
};

/**
 * Sleep helper with exponential jitter
 */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * LLM Execution Router
 * Enforces strictly self-hosted production fallback:
 * 7B (Primary) -> 3B (Fast) -> 1.5B (Edge) -> 503 AI_ENGINE_UNAVAILABLE
 */
class LLMRouter {
  constructor() {
    this.latencyHistory = new Map();
  }

  recordLatencySample(scopeKey, latencyMs) {
    if (!this.latencyHistory.has(scopeKey)) {
      this.latencyHistory.set(scopeKey, []);
    }
    const samples = this.latencyHistory.get(scopeKey);
    samples.push(latencyMs);
    if (samples.length > 50) samples.shift();
  }

  isSloDegraded(scopeKey, thresholdMs = 450) {
    const samples = this.latencyHistory.get(scopeKey) || [];
    if (samples.length < 5) return false;
    const sorted = [...samples].sort((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)];
    return p95 > thresholdMs;
  }

  /**
   * Routes and executes request across primary and self-hosted fallback cascade
   */
  async execute({
    organizationId,
    sessionId,
    turnId,
    messages,
    tools = [],
    modelPolicy = {},
    stream = false,
    signal,
    isTest = process.env.NODE_ENV === 'test',
  }) {
    const primaryModel = isTest
      ? (modelPolicy.primaryModel === 'mock-model' || !modelPolicy.primaryModel ? 'mock-model' : modelPolicy.primaryModel)
      : (modelPolicy.primaryModel || 'vocalis-7b-instruct');

    let fallbackModels = isTest
      ? (modelPolicy.fallbackModels || [])
      : (modelPolicy.fallbackModels || ['vocalis-3b-fast', 'vocalis-1.5b-edge']);

    // SLO-aware dynamic elevation
    const primaryScope = circuitBreaker.getScopeKey({ organizationId, provider: 'selfhosted', model: primaryModel });
    if (!isTest && this.isSloDegraded(primaryScope, 450)) {
      logger.warn(`[LLMRouter] Primary model ${primaryModel} p95 latency degraded. Elevating vocalis-3b-fast tier for voice SLO.`);
      fallbackModels = ['vocalis-3b-fast', primaryModel, 'vocalis-1.5b-edge'];
    }

    const executionPlan = [primaryModel, ...fallbackModels];
    let lastError = null;
    let attemptCounter = 0;

    for (const modelKey of executionPlan) {
      const modelInfo = getModelInfo(modelKey);
      const provider = isTest && (modelKey === 'mock-model' || modelInfo.isMock) ? 'mock' : modelInfo.provider;

      // 1. Production Mock Fallback Prohibition Guard
      if (modelInfo.isMock && !isTest && process.env.NODE_ENV === 'production') {
        logger.error(`[LLMRouter] LocalMockLLMProvider is strictly prohibited in production fallback cascade`);
        continue;
      }

      const scopeKey = circuitBreaker.getScopeKey({ organizationId, provider, model: modelInfo.id });

      // 2. Check Circuit Breaker
      if (!circuitBreaker.canExecute(scopeKey)) {
        logger.warn(`[LLMRouter] Circuit breaker is OPEN for ${scopeKey}. Skipping to fallback.`);
        attemptCounter += 1;
        await this._recordAttempt({
          organizationId,
          sessionId,
          turnId,
          attemptNumber: attemptCounter,
          provider,
          model: modelInfo.id,
          status: 'circuit_broken',
          error: 'Circuit breaker is open due to consecutive failures',
        });
        continue;
      }

      // 3. Retry loop with exponential backoff
      const maxRetries = 1;
      let attemptInModel = 0;

      while (attemptInModel <= maxRetries) {
        attemptCounter += 1;
        attemptInModel += 1;
        const startTime = Date.now();

        try {
          const providerInstance = getProviderInstance(provider);

          const result = await withTimeout(
            providerInstance.generateResponse({
              model: modelInfo.id,
              messages,
              tools,
              temperature: modelPolicy.temperature || modelInfo.defaultTemperature || 0.7,
              maxTokens: modelPolicy.maxTokens || modelInfo.maxOutputTokens || 1024,
              signal,
              organizationId,
              modelVersionId: modelPolicy.modelVersionId || 'base',
            }),
            20000,
            `Model ${modelInfo.id} timed out`
          );

          const durationMs = Date.now() - startTime;

          // Record circuit breaker success
          circuitBreaker.recordSuccess(scopeKey);

          // Calculate cost using versioned model pricing
          const costUsd = await calculateCost({
            provider,
            model: modelInfo.id,
            inputTokens: result.inputTokens,
            outputTokens: result.outputTokens,
          });

          // Persist immutable execution audit attempt
          await this._recordAttempt({
            organizationId,
            sessionId,
            turnId,
            attemptNumber: attemptCounter,
            provider,
            model: modelInfo.id,
            status: 'success',
            inputTokens: result.inputTokens,
            outputTokens: result.outputTokens,
            totalTokens: result.inputTokens + result.outputTokens,
            costUsd,
            durationMs,
          });

          const inTokens = result.inputTokens || result.usage?.inputTokens || 10;
          const outTokens = result.outputTokens || result.usage?.outputTokens || 10;

          return {
            ...result,
            inputTokens: inTokens,
            outputTokens: outTokens,
            totalTokens: inTokens + outTokens,
            usage: {
              inputTokens: inTokens,
              outputTokens: outTokens,
              totalTokens: inTokens + outTokens,
            },
            costUsd,
            attemptCount: attemptCounter,
          };
        } catch (err) {
          const durationMs = Date.now() - startTime;
          lastError = err;

          // Check if error is due to intentional abort
          if (err.code === 'REQUEST_ABORTED' || signal?.aborted) {
            throw err;
          }

          circuitBreaker.recordFailure(scopeKey);

          logger.warn(`[LLMRouter] Model ${modelKey} (attempt ${attemptInModel}) failed: ${err.message}`);

          await this._recordAttempt({
            organizationId,
            sessionId,
            turnId,
            attemptNumber: attemptCounter,
            provider,
            model: modelInfo.id,
            status: 'failed',
            error: err.message,
            durationMs,
          });

          // If retry is possible, wait with backoff
          if (attemptInModel <= maxRetries) {
            await sleep(50 * Math.pow(2, attemptInModel));
          }
        }
      }
    }

    // 4. All models exhausted: fail safely with 503
    logger.error(`[LLMRouter] All self-hosted models exhausted. Final error: ${lastError?.message}`);
    throw new AppError(
      `All self-hosted AI engine tiers failed. ${lastError?.message || 'No available inference nodes.'}`,
      503,
      'ALL_PROVIDERS_FAILED'
    );
  }

  /**
   * Streams token output via SSE using self-hosted engine
   */
  async stream({
    organizationId,
    sessionId,
    turnId,
    messages,
    tools = [],
    modelPolicy = {},
    signal,
    isTest = process.env.NODE_ENV === 'test',
    onToken,
  }) {
    const primaryModel = isTest ? 'mock-model' : (modelPolicy.primaryModel || 'vocalis-7b-instruct');
    const modelInfo = getModelInfo(primaryModel);
    const provider = isTest && (primaryModel === 'mock-model' || modelInfo.isMock) ? 'mock' : modelInfo.provider;
    const providerInstance = getProviderInstance(provider);

    return providerInstance.generateStream({
      model: modelInfo.id,
      messages,
      tools,
      temperature: modelPolicy.temperature || 0.7,
      maxTokens: modelPolicy.maxTokens || 1024,
      signal,
      organizationId,
      onToken,
    });
  }

  async _recordAttempt(data) {
    try {
      await LLMExecutionAttempt.create({
        organizationId: data.organizationId,
        sessionId: data.sessionId,
        turnId: data.turnId,
        attemptIndex: data.attemptNumber || data.attemptIndex || 1,
        provider: data.provider || 'selfhosted',
        model: data.model || 'vocalis-7b-instruct',
        pricingVersion: data.pricingVersion || 'v1',
        inputTokens: data.inputTokens || 0,
        outputTokens: data.outputTokens || 0,
        totalTokens: (data.inputTokens || 0) + (data.outputTokens || 0),
        costUsdCents: Number.isFinite(data.costUsdCents)
          ? data.costUsdCents
          : Number.isFinite(data.costUsd?.costUsdCents)
          ? data.costUsd.costUsdCents
          : Math.round((Number(data.costUsd) || 0) * 100) || 0,
        latencyMs: data.durationMs || data.latencyMs || 0,
        status: data.status || 'success',
        error: data.error,
        timestamp: new Date(),
      });
    } catch (auditErr) {
      logger.warn(`Failed to persist LLMExecutionAttempt: ${auditErr.message}`);
    }
  }
}

const llmRouter = new LLMRouter();

module.exports = {
  llmRouter,
  LLMRouter,
  providers,
};
