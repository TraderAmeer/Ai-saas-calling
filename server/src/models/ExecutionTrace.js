const mongoose = require('mongoose');

const executionTraceSchema = new mongoose.Schema(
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
    agentVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AgentVersion',
      required: true,
    },
    spans: [
      {
        name: { type: String, required: true },
        stage: {
          type: String,
          enum: [
            'session_guard',
            'rag_retrieval',
            'prompt_assembly',
            'guardrail_check',
            'llm_router',
            'tool_execution',
            'persistence',
          ],
          required: true,
        },
        startedAt: { type: Date, required: true },
        completedAt: { type: Date, required: true },
        durationMs: { type: Number, required: true },
        status: { type: String, enum: ['success', 'failed', 'skipped', 'interrupted'], default: 'success' },
        metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
        error: { type: String, default: null },
      },
    ],
    totalDurationMs: {
      type: Number,
      required: true,
      default: 0,
    },
    status: {
      type: String,
      enum: ['completed', 'failed', 'interrupted'],
      default: 'completed',
    },
  },
  { timestamps: true }
);

executionTraceSchema.index({ organizationId: 1, sessionId: 1, turnId: 1 });
executionTraceSchema.index({ organizationId: 1, createdAt: -1 });

module.exports = mongoose.model('ExecutionTrace', executionTraceSchema);
