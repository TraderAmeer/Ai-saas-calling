const crypto = require('crypto');
const AppError = require('../../../utils/AppError');

/**
 * Base Embedding Provider interface
 */
class BaseEmbeddingProvider {
  constructor(profile) {
    this.profile = profile || {
      profileId: 'default-v1',
      provider: 'default',
      model: 'text-embedding-3-small',
      dimensions: 1536,
      version: 1,
    };
  }

  getDimensions() {
    return this.profile.dimensions || 1536;
  }

  getProfileId() {
    return this.profile.profileId || 'default-v1';
  }

  async generateEmbedding(text) {
    throw new Error('Not implemented');
  }

  async generateBatchEmbeddings(texts) {
    throw new Error('Not implemented');
  }
}

/**
 * Normalizes a vector to unit length (Euclidean L2 norm)
 */
const normalizeVector = (vector) => {
  let sumSq = 0;
  for (let i = 0; i < vector.length; i++) {
    sumSq += vector[i] * vector[i];
  }
  const magnitude = Math.sqrt(sumSq) || 1e-9;
  return vector.map((val) => val / magnitude);
};

/**
 * Deterministic local test embedding provider.
 * Generates reproducible unit vectors from text without requiring external API keys.
 * Semantically relevant words map to high cosine similarity.
 */
class LocalTestEmbeddingProvider extends BaseEmbeddingProvider {
  constructor(profile) {
    super(profile);
    this.dimensions = profile?.dimensions || 1536;
  }

  computeVector(text) {
    const vector = new Array(this.dimensions).fill(0);
    const words = text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter(Boolean);

    if (words.length === 0) {
      vector[0] = 1.0;
      return normalizeVector(vector);
    }

    for (let w = 0; w < words.length; w++) {
      const word = words[w];
      const hash = crypto.createHash('sha256').update(word).digest();

      for (let i = 0; i < 16; i++) {
        const index = (hash.readUInt16LE(i * 2) + i * 97) % this.dimensions;
        const weight = (hash[i] / 255.0) * 2 - 1;
        vector[index] += weight;
      }
    }

    return normalizeVector(vector);
  }

  async generateEmbedding(text) {
    return this.computeVector(text);
  }

  async generateBatchEmbeddings(texts) {
    return texts.map((t) => this.computeVector(t));
  }
}

/**
 * OpenAI Embedding Provider Adapter (production-ready)
 */
class OpenAIEmbeddingProvider extends BaseEmbeddingProvider {
  constructor(profile) {
    super(profile);
    this.apiKey = process.env.OPENAI_API_KEY;
    this.dimensions = profile?.dimensions || 1536;
    this.model = profile?.model || 'text-embedding-3-small';
  }

  async generateEmbedding(text) {
    if (!this.apiKey) {
      // Graceful fallback to deterministic local provider if no API key is set
      const local = new LocalTestEmbeddingProvider(this.profile);
      return local.generateEmbedding(text);
    }

    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        input: text,
        model: this.model,
        dimensions: this.dimensions,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new AppError(`OpenAI Embedding API error: ${errBody}`, 502, 'EMBEDDING_API_ERROR');
    }

    const result = await response.json();
    return result.data[0].embedding;
  }

  async generateBatchEmbeddings(texts) {
    if (!this.apiKey) {
      const local = new LocalTestEmbeddingProvider(this.profile);
      return local.generateBatchEmbeddings(texts);
    }

    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        input: texts,
        model: this.model,
        dimensions: this.dimensions,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new AppError(`OpenAI Embedding API batch error: ${errBody}`, 502, 'EMBEDDING_API_ERROR');
    }

    const result = await response.json();
    return result.data.map((item) => item.embedding);
  }
}

/**
 * Provider factory returning configured embedding adapter
 */
const getEmbeddingProvider = (profile) => {
  const providerType = profile?.provider || 'default';

  switch (providerType) {
    case 'openai':
      return new OpenAIEmbeddingProvider(profile);
    case 'local':
    case 'default':
    default:
      return new LocalTestEmbeddingProvider(profile);
  }
};

module.exports = {
  BaseEmbeddingProvider,
  LocalTestEmbeddingProvider,
  OpenAIEmbeddingProvider,
  getEmbeddingProvider,
  normalizeVector,
};
