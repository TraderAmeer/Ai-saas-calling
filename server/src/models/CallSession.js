const mongoose = require('mongoose');

const callSessionSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization ID is required'],
      index: true,
    },
    agentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agent',
      required: [true, 'Agent ID is required'],
      index: true,
    },
    agentVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AgentVersion',
      required: [true, 'AgentVersion ID is required'],
      index: true,
    },
    conversationSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ConversationSession',
      required: [true, 'ConversationSession ID is required'],
      index: true,
    },
    telephonyProvider: {
      type: String,
      required: true,
      enum: ['mock', 'twilio', 'telnyx', 'generic_sip'],
      default: 'mock',
    },
    providerCallId: {
      type: String,
      required: true,
      index: true,
    },
    idempotencyKey: {
      type: String,
      default: null,
    },
    fromNumber: {
      type: String,
      required: true,
      trim: true,
    },
    toNumber: {
      type: String,
      required: true,
      trim: true,
    },
    direction: {
      type: String,
      enum: ['inbound', 'outbound'],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: [
        'initiating',
        'ringing',
        'answered',
        'connecting_media',
        'active',
        'transferring',
        'completed',
        'failed',
        'cancelled',
      ],
      default: 'initiating',
      index: true,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    answeredAt: {
      type: Date,
      default: null,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    durationSeconds: {
      type: Number,
      default: 0,
    },
    terminationReason: {
      type: String,
      enum: [
        'normal_clearing',
        'caller_hangup',
        'agent_hangup',
        'transferred',
        'timeout',
        'ai_error',
        'media_timeout',
        'system_shutdown',
        'rejected',
        'unallocated_number',
        'unknown',
      ],
      default: 'unknown',
    },
    recording: {
      status: {
        type: String,
        enum: ['none', 'recording', 'completed', 'failed'],
        default: 'none',
      },
      providerRecordingId: { type: String, default: null },
      durationSeconds: { type: Number, default: 0 },
      recordingUrlSafeReference: { type: String, default: null },
    },
    metrics: {
      latency: {
        avgSttMs: { type: Number, default: 0 },
        avgLlmMs: { type: Number, default: 0 },
        avgTtsMs: { type: Number, default: 0 },
        firstAudioByteMs: { type: Number, default: 0 },
      },
      turnCount: { type: Number, default: 0 },
      interruptionsCount: { type: Number, default: 0 },
    },
    usage: {
      telephonySeconds: { type: Number, default: 0 },
      sttSeconds: { type: Number, default: 0 },
      llmInputTokens: { type: Number, default: 0 },
      llmOutputTokens: { type: Number, default: 0 },
      ttsCharacters: { type: Number, default: 0 },
    },
    cost: {
      telephonyCostCents: { type: Number, default: 0 },
      sttCostCents: { type: Number, default: 0 },
      llmCostCents: { type: Number, default: 0 },
      ttsCostCents: { type: Number, default: 0 },
      totalCostCents: { type: Number, default: 0 },
      currency: { type: String, default: 'USD' },
    },
    contextVariables: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
// 1. Tenant listing and filtering
callSessionSchema.index({ organizationId: 1, createdAt: -1 });
callSessionSchema.index({ organizationId: 1, status: 1 });
callSessionSchema.index({ organizationId: 1, agentId: 1 });
// 2. Global provider lookup index
callSessionSchema.index({ telephonyProvider: 1, providerCallId: 1 }, { unique: true });
// 3. Outbound idempotency index
callSessionSchema.index(
  { organizationId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('CallSession', callSessionSchema);
