const mongoose = require('mongoose');

const knowledgeBaseSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization ID is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Knowledge base name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },

    // Active Embedding Profile (Guarantees Vector Dimension Consistency)
    embeddingProfile: {
      profileId: {
        type: String,
        default: 'default-v1',
      },
      provider: {
        type: String,
        enum: ['default', 'openai', 'voyage', 'cohere', 'local'],
        default: 'default',
      },
      model: {
        type: String,
        default: 'text-embedding-3-small',
      },
      dimensions: {
        type: Number,
        default: 1536,
      },
      version: {
        type: Number,
        default: 1,
      },
    },

    // Chunking & Retrieval Parameters
    configuration: {
      chunkSize: {
        type: Number,
        min: 100,
        max: 2000,
        default: 500, // words/tokens
      },
      chunkOverlap: {
        type: Number,
        min: 0,
        max: 500,
        default: 50,
      },
      topK: {
        type: Number,
        min: 1,
        max: 20,
        default: 4,
      },
      similarityThreshold: {
        type: Number,
        min: 0.0,
        max: 1.0,
        default: 0.65,
      },
    },

    // Reconcilable metrics (safe against concurrent crashes)
    metrics: {
      documentCount: {
        type: Number,
        default: 0,
      },
      totalChunks: {
        type: Number,
        default: 0,
      },
      totalTokens: {
        type: Number,
        default: 0,
      },
      lastReconciledAt: {
        type: Date,
        default: Date.now,
      },
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound multi-tenant indexes
knowledgeBaseSchema.index({ organizationId: 1, name: 1 });
knowledgeBaseSchema.index({ organizationId: 1, createdAt: -1 });

const KnowledgeBase = mongoose.model('KnowledgeBase', knowledgeBaseSchema);

module.exports = KnowledgeBase;
