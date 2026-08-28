const mongoose = require('mongoose');

const callEventSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization ID is required'],
      index: true,
    },
    callSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CallSession',
      required: [true, 'CallSession ID is required'],
      index: true,
    },
    sequenceNumber: {
      type: Number,
      required: true,
    },
    eventType: {
      type: String,
      required: true,
      enum: [
        'call.initiated',
        'call.ringing',
        'call.answered',
        'media.connected',
        'media.disconnected',
        'speech.started',
        'transcript.partial',
        'transcript.final',
        'ai.thinking',
        'ai.response',
        'tts.started',
        'tts.first_audio',
        'tts.completed',
        'speech.interrupted',
        'tool.started',
        'tool.completed',
        'rag.retrieval',
        'call.transferred',
        'call.completed',
        'call.failed',
        'call.cancelled',
        'recording.started',
        'recording.completed',
        'recording.failed',
      ],
      index: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    latencyMs: {
      type: Number,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for strictly ordered event streams per call
callEventSchema.index({ organizationId: 1, callSessionId: 1, sequenceNumber: 1 }, { unique: true });
callEventSchema.index({ organizationId: 1, callSessionId: 1, createdAt: 1 });

module.exports = mongoose.model('CallEvent', callEventSchema);
