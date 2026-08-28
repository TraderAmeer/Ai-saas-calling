const mongoose = require('mongoose');
const AppError = require('../utils/AppError');

const agentVersionSchema = new mongoose.Schema(
  {
    agentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agent',
      required: true,
      index: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    versionNumber: {
      type: Number,
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: '',
    },
    // Deep frozen immutable snapshot of draftConfiguration at publish time
    configuration: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    changeNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: 'Published release',
    },
    status: {
      type: String,
      enum: ['active', 'superseded', 'archived'],
      default: 'active',
      index: true,
    },
    publishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    publishedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Indexes
// 1. Sequential version numbering per agent
agentVersionSchema.index({ agentId: 1, versionNumber: 1 }, { unique: true });

// 2. Single-active version guarantee across agent history
agentVersionSchema.index(
  { agentId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } }
);

// 3. Tenant-scoped version lookup
agentVersionSchema.index({ organizationId: 1, agentId: 1 });

// Database-Level Immutability Guard
// Prevent mutation of configuration, versionNumber, or agentId after creation
agentVersionSchema.pre('save', function (next) {
  if (!this.isNew) {
    if (
      this.isModified('configuration') ||
      this.isModified('versionNumber') ||
      this.isModified('agentId') ||
      this.isModified('organizationId') ||
      this.isModified('publishedBy')
    ) {
      return next(new AppError('AgentVersion configuration and metadata are immutable', 400, 'IMMUTABLE_VERSION_ERROR'));
    }
  }
  next();
});

agentVersionSchema.pre(['updateOne', 'findOneAndUpdate', 'updateMany'], function (next) {
  const update = this.getUpdate();
  if (update) {
    const forbidden = ['configuration', 'versionNumber', 'agentId', 'organizationId', 'publishedBy'];
    const updateKeys = Object.keys(update.$set || update);
    const hasForbidden = forbidden.some((field) => updateKeys.includes(field));
    if (hasForbidden) {
      return next(new AppError('AgentVersion configuration and metadata are immutable', 400, 'IMMUTABLE_VERSION_ERROR'));
    }
  }
  next();
});

module.exports = mongoose.model('AgentVersion', agentVersionSchema);
