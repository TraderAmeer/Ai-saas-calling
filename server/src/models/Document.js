const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema(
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
    name: {
      type: String,
      required: [true, 'Document name is required'],
      trim: true,
      maxlength: [200, 'Document name cannot exceed 200 characters'],
    },
    sourceType: {
      type: String,
      enum: ['pdf', 'docx', 'txt', 'markdown', 'raw_text'],
      required: [true, 'Source type is required'],
    },
    mimeType: {
      type: String,
      required: [true, 'MIME type is required'],
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    storageKey: {
      type: String,
      required: [true, 'Storage key is required'],
    },

    // Ingestion state machine
    status: {
      type: String,
      enum: ['pending', 'extracting', 'chunking', 'embedding', 'indexed', 'failed'],
      default: 'pending',
      index: true,
    },
    processingError: {
      type: String,
      default: null,
    },
    retryCount: {
      type: Number,
      default: 0,
    },

    // Content & Embedding Metrics
    characterCount: {
      type: Number,
      default: 0,
    },
    tokenCount: {
      type: Number,
      default: 0,
    },
    chunkCount: {
      type: Number,
      default: 0,
    },
    embeddingProfileId: {
      type: String,
      default: 'default-v1',
    },

    metadata: {
      type: Map,
      of: String,
      default: {},
    },

    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    processedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound multi-tenant indexes
documentSchema.index({ organizationId: 1, knowledgeBaseId: 1, status: 1 });
documentSchema.index({ organizationId: 1, knowledgeBaseId: 1, name: 1 });
documentSchema.index({ organizationId: 1, createdAt: -1 });

const Document = mongoose.model('Document', documentSchema);

module.exports = Document;
