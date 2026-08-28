const mongoose = require('mongoose');

const llmExecutionAttemptSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ConversationSession',
      required: true,
      index: true,
    },
    turnId: {
      type: String,
      required: true,
      index: true,
    },
    attemptIndex: {
      type: Number,
      required: true,
      default: 1,
    },
    provider: {
      type: String,
      required: true,
      trim: true,
    },
    model: {
      type: String,
      required: true,
      trim: true,
    },
    pricingVersion: {
      type: String,
      required: true,
      trim: true,
    },
    inputTokens: {
      type: Number,
      required: true,
      default: 0,
    },
    outputTokens: {
      type: Number,
      required: true,
      default: 0,
    },
    totalTokens: {
      type: Number,
      required: true,
      default: 0,
    },
    costUsdCents: {
      type: Number,
      required: true,
      default: 0,
    },
    currency: {
      type: String,
      default: 'USD',
    },
    latencyMs: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['success', 'failed', 'aborted', 'circuit_open', 'rate_limited'],
      required: true,
    },
    error: {
      type: String,
      default: null,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

llmExecutionAttemptSchema.index({ organizationId: 1, sessionId: 1, turnId: 1 });
llmExecutionAttemptSchema.index({ organizationId: 1, createdAt: -1 });

module.exports = mongoose.model('LLMExecutionAttempt', llmExecutionAttemptSchema);
