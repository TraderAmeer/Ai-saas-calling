/**
 * Model Registry Catalog
 * Maps model keys to capabilities, token context windows, and output constraints.
 * Production models are strictly self-hosted Vocalis open-weight models.
 */

const MODEL_REGISTRY = {
  // Self-Hosted Vocalis Production Models (Our Own System)
  'vocalis-7b-instruct': {
    id: 'vocalis-7b-instruct',
    provider: 'selfhosted',
    displayName: 'Vocalis 7B Instruct (Primary AI Brain)',
    contextWindow: 8192,
    maxOutputTokens: 2048,
    supportsTools: true,
    supportsStreaming: true,
    supportsStructuredOutput: true,
    defaultTemperature: 0.7,
    isMock: false,
    isSelfHosted: true,
    tier: 'primary',
  },
  'vocalis-3b-fast': {
    id: 'vocalis-3b-fast',
    provider: 'selfhosted',
    displayName: 'Vocalis 3B Fast (Low Latency Tier)',
    contextWindow: 8192,
    maxOutputTokens: 2048,
    supportsTools: true,
    supportsStreaming: true,
    supportsStructuredOutput: true,
    defaultTemperature: 0.7,
    isMock: false,
    isSelfHosted: true,
    tier: 'fast',
  },
  'vocalis-1.5b-edge': {
    id: 'vocalis-1.5b-edge',
    provider: 'selfhosted',
    displayName: 'Vocalis 1.5B Edge (Resource Saver Tier)',
    contextWindow: 4096,
    maxOutputTokens: 1024,
    supportsTools: true,
    supportsStreaming: true,
    supportsStructuredOutput: true,
    defaultTemperature: 0.6,
    isMock: false,
    isSelfHosted: true,
    tier: 'edge',
  },

  // Mock (Restricted strictly to TEST/DEV/CI environments)
  'mock-model': {
    id: 'mock-model',
    provider: 'mock',
    displayName: 'Local Deterministic Mock Model',
    contextWindow: 32000,
    maxOutputTokens: 2048,
    supportsTools: true,
    supportsStreaming: true,
    supportsStructuredOutput: true,
    defaultTemperature: 0.0,
    isMock: true,
    isSelfHosted: false,
  },
};

const getModelInfo = (modelId) => {
  if (!modelId) return MODEL_REGISTRY['vocalis-7b-instruct'];
  const normalized = modelId.toLowerCase().trim();
  const found = MODEL_REGISTRY[normalized];
  if (found) return found;

  // Default to self-hosted 7B if alias is not recognized
  return {
    id: modelId,
    provider: 'selfhosted',
    displayName: modelId,
    contextWindow: 8192,
    maxOutputTokens: 2048,
    supportsTools: true,
    supportsStreaming: true,
    supportsStructuredOutput: true,
    defaultTemperature: 0.7,
    isMock: false,
    isSelfHosted: true,
  };
};

module.exports = {
  MODEL_REGISTRY,
  getModelInfo,
};
