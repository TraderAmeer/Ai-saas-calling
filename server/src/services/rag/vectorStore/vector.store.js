const DocumentChunk = require('../../../models/DocumentChunk');
const AppError = require('../../../utils/AppError');
const logger = require('../../../utils/logger');

/**
 * Computes cosine similarity between two unit-normalized float arrays
 */
const computeCosineSimilarity = (vecA, vecB) => {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
  let dotProduct = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
  }
  return Math.max(0, Math.min(1, dotProduct));
};

/**
 * Base Vector Store interface
 */
class BaseVectorStore {
  async insertChunks(chunks) {
    throw new Error('Not implemented');
  }

  async deleteDocumentChunks(documentId, organizationId) {
    throw new Error('Not implemented');
  }

  async deleteKnowledgeBaseChunks(knowledgeBaseId, organizationId) {
    throw new Error('Not implemented');
  }

  async similaritySearch({ organizationId, knowledgeBaseId, profileId, queryVector, topK, threshold }) {
    throw new Error('Not implemented');
  }
}

/**
 * MongoDB Vector Store implementation with strict multi-tenant pre-filtering
 */
class MongoVectorStore extends BaseVectorStore {
  async insertChunks(chunks) {
    if (!chunks || chunks.length === 0) return [];
    return await DocumentChunk.insertMany(chunks, { ordered: false });
  }

  async deleteDocumentChunks(documentId, organizationId) {
    const result = await DocumentChunk.deleteMany({
      documentId,
      organizationId,
    });
    return result.deletedCount;
  }

  async deleteKnowledgeBaseChunks(knowledgeBaseId, organizationId) {
    const result = await DocumentChunk.deleteMany({
      knowledgeBaseId,
      organizationId,
    });
    return result.deletedCount;
  }

  /**
   * Semantic similarity search with strict organizationId and active profile pre-filtering
   */
  async similaritySearch({
    organizationId,
    knowledgeBaseId,
    profileId,
    queryVector,
    topK = 4,
    threshold = 0.65,
  }) {
    if (!organizationId || !knowledgeBaseId) {
      throw new AppError('Tenant organizationId and knowledgeBaseId are required for retrieval', 400);
    }

    if (!queryVector || queryVector.length === 0) {
      throw new AppError('Query vector is required for similarity search', 400);
    }

    // Strict multi-tenant query filter
    const filter = {
      organizationId,
      knowledgeBaseId,
    };
    if (profileId) {
      filter.profileId = profileId;
    }

    // Retrieve chunks with embeddings matching the tenant filter
    const chunks = await DocumentChunk.find(filter)
      .select('+embedding')
      .lean();

    if (!chunks || chunks.length === 0) {
      return [];
    }

    // Validate vector dimensions consistency
    if (chunks[0].dimensions !== queryVector.length) {
      throw new AppError(
        `Vector dimension mismatch: Query has ${queryVector.length} dimensions but index has ${chunks[0].dimensions}`,
        400,
        'VECTOR_DIMENSION_MISMATCH'
      );
    }

    // Score candidates using exact cosine similarity
    const scoredResults = chunks.map((chunk) => {
      const score = computeCosineSimilarity(queryVector, chunk.embedding);
      return {
        documentId: chunk.documentId,
        documentName: chunk.metadata?.documentName || 'Unknown Document',
        chunkId: chunk.chunkId,
        sectionHeader: chunk.metadata?.sectionHeader || '',
        pageNumber: chunk.metadata?.pageNumber || null,
        score: Math.round(score * 10000) / 10000,
        content: chunk.content,
      };
    });

    // Filter by threshold and take topK
    return scoredResults
      .filter((item) => item.score >= threshold)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}

let vectorStoreInstance = null;

const getVectorStore = () => {
  if (!vectorStoreInstance) {
    vectorStoreInstance = new MongoVectorStore();
  }
  return vectorStoreInstance;
};

module.exports = {
  BaseVectorStore,
  MongoVectorStore,
  getVectorStore,
  computeCosineSimilarity,
};
