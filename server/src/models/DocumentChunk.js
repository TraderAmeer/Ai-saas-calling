const mongoose = require('mongoose');

const documentChunkSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization ID is required'],
      index: true,
    },
    knowledgeBaseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'KnowledgeBase',
      required: [true, 'Knowledge Base ID is required'],
      index: true,
    },
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: [true, 'Document ID is required'],
      index: true,
    },
    chunkId: {
      type: String,
      required: [true, 'Deterministic chunk identifier is required'],
    },
    chunkIndex: {
      type: Number,
      required: [true, 'Chunk index is required'],
    },
    content: {
      type: String,
      required: [true, 'Chunk text content is required'],
    },
    tokenCount: {
      type: Number,
      required: [true, 'Token count is required'],
    },
    profileId: {
      type: String,
      required: [true, 'Embedding profile ID is required'],
    },
    dimensions: {
      type: Number,
      required: [true, 'Vector dimensions is required'],
    },
    embedding: {
      type: [Number],
      required: [true, 'Vector embedding array is required'],
      select: false, // Excluded from default queries to optimize memory and network throughput
    },
    metadata: {
      documentName: {
        type: String,
        required: true,
      },
      sourceType: {
        type: String,
        required: true,
      },
      sectionHeader: {
        type: String,
        default: '',
      },
      pageNumber: {
        type: Number,
        default: null,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for multi-tenant similarity retrieval and deterministic uniqueness
documentChunkSchema.index({ organizationId: 1, knowledgeBaseId: 1, profileId: 1 });
documentChunkSchema.index({ documentId: 1, chunkIndex: 1 }, { unique: true });
documentChunkSchema.index({ chunkId: 1 }, { unique: true });

const DocumentChunk = mongoose.model('DocumentChunk', documentChunkSchema);

module.exports = DocumentChunk;
