const mongoose = require('mongoose');

const conversationMessageSchema = new mongoose.Schema(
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
    // Contiguous sequence number per session (1, 2, 3...)
    sequenceNumber: {
      type: Number,
      required: true,
    },
    // Idempotency key for deduplication of network retries
    idempotencyKey: {
      type: String,
      trim: true,
      default: null,
    },
    role: {
      type: String,
      enum: ['system', 'user', 'assistant', 'tool'],
      required: true,
    },
    content: {
      type: String,
      default: '',
    },
    // Tool calls initiated by assistant
    toolCalls: [
      {
        toolCallId: { type: String, required: true },
        name: { type: String, required: true },
        arguments: { type: mongoose.Schema.Types.Mixed, default: {} },
      },
    ],
    // Tool response metadata (when role === 'tool')
    toolCallId: {
      type: String,
      default: null,
    },
    toolName: {
      type: String,
      default: null,
    },
    // Grounded knowledge base citations
    retrievedCitations: [
      {
        documentName: { type: String },
        chunkId: { type: String },
        score: { type: Number },
        snippet: { type: String },
      },
    ],
    // Token usage per message
    tokenUsage: {
      inputTokens: { type: Number, default: 0 },
      outputTokens: { type: Number, default: 0 },
      totalTokens: { type: Number, default: 0 },
    },
    status: {
      type: String,
      enum: ['completed', 'interrupted', 'failed'],
      default: 'completed',
    },
    latencyMs: {
      type: Number,
      default: 0,
    },
    provider: {
      type: String,
      default: null,
    },
    model: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

// Indexes
// 1. Strict deterministic ordering index
conversationMessageSchema.index(
  { organizationId: 1, sessionId: 1, sequenceNumber: 1 },
  { unique: true }
);

// 2. Chronological retrieval index
conversationMessageSchema.index({ organizationId: 1, sessionId: 1, createdAt: 1 });

// 3. Turn idempotency deduplication index (partial filter for string keys only)
conversationMessageSchema.index(
  { organizationId: 1, sessionId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('ConversationMessage', conversationMessageSchema);
