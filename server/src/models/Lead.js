const mongoose = require('mongoose');

const leadSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization ID is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Lead name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    phoneNumber: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    normalizedPhoneNumber: {
      type: String,
      required: [true, 'Normalized phone number is required'],
      trim: true,
      index: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
      maxlength: [150, 'Email cannot exceed 150 characters'],
    },
    source: {
      type: String,
      default: 'speed_to_lead_web',
      trim: true,
      maxlength: [50, 'Source cannot exceed 50 characters'],
    },
    status: {
      type: String,
      enum: [
        'new',
        'queued',
        'calling',
        'connected',
        'completed',
        'failed',
        'do_not_contact',
      ],
      default: 'new',
      index: true,
    },
    assignedAgentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agent',
      default: null,
      index: true,
    },
    assignedAgentVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AgentVersion',
      default: null,
      index: true,
    },
    lastContactedAt: {
      type: Date,
      default: null,
    },
    callCount: {
      type: Number,
      default: 0,
    },
    lastCallSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CallSession',
      default: null,
    },
    idempotencyKey: {
      type: String,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Compound Indexes
// 1. Tenant lookup by normalized phone
leadSchema.index({ organizationId: 1, normalizedPhoneNumber: 1 });
// 2. Tenant listing by status and creation time
leadSchema.index({ organizationId: 1, status: 1, createdAt: -1 });
leadSchema.index({ organizationId: 1, createdAt: -1 });
// 3. Tenant-scoped unique idempotency index (partial for non-null strings)
leadSchema.index(
  { organizationId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('Lead', leadSchema);
