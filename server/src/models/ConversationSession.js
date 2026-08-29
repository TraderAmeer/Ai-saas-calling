const mongoose = require('mongoose');

const conversationSessionSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    agentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agent',
      required: true,
      index: true,
    },
    agentVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AgentVersion',
      required: true,
      index: true,
    },
    channel: {
      type: String,
      enum: ['web_chat', 'api_test', 'voice_playground', 'telephony_future'],
      default: 'api_test',
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'interrupted', 'failed'],
      default: 'active',
      index: true,
    },
    // Session Turn Concurrency Lock
    lock: {
      isLocked: {
        type: Boolean,
        default: false,
      },
      lockedAt: {
        type: Date,
        default: null,
      },
      activeTurnId: {
        type: String,
        default: null,
      },
    },
    // Strongly-typed primitive session context variables
    contextVariables: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    // Active Model & Provider metadata
    activeProvider: {
      type: String,
      default: 'openai',
    },
    activeModel: {
      type: String,
      default: 'gpt-4o',
    },
    // Aggregated session metrics
    metrics: {
      turnCount: { type: Number, default: 0 },
      toolCallsCount: { type: Number, default: 0 },
      totalInputTokens: { type: Number, default: 0 },
      totalOutputTokens: { type: Number, default: 0 },
      totalTokens: { type: Number, default: 0 },
      estimatedCostUsdCents: { type: Number, default: 0 },
      durationMs: { type: Number, default: 0 },
      errorCount: { type: Number, default: 0 },
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

// Multi-tenant indexes
conversationSessionSchema.index({ organizationId: 1, agentId: 1, createdAt: -1 });
conversationSessionSchema.index({ organizationId: 1, status: 1 });
conversationSessionSchema.index({ organizationId: 1, createdAt: -1 });

module.exports = mongoose.model('ConversationSession', conversationSessionSchema);
