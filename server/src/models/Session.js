const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization ID is required'],
      index: true,
    },
    refreshTokenHash: {
      type: String,
      required: [true, 'Refresh token hash is required'],
      index: true,
    },
    jti: {
      type: String,
      required: [true, 'Token identifier (jti) is required'],
      unique: true,
      index: true,
    },
    userAgent: {
      type: String,
      default: 'Unknown',
    },
    ip: {
      type: String,
      default: 'Unknown',
    },
    expiresAt: {
      type: Date,
      required: [true, 'Expiration timestamp is required'],
      index: { expires: 0 }, // TTL index: automatically deletes document when expiresAt timestamp is reached
    },
    revokedAt: {
      type: Date,
      default: null,
      index: true,
    },
    lastUsedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for finding active user sessions
sessionSchema.index({ userId: 1, revokedAt: 1 });

// Helper method to check if session is active
sessionSchema.methods.isActive = function () {
  return !this.revokedAt && this.expiresAt > new Date();
};

const Session = mongoose.model('Session', sessionSchema);

module.exports = Session;
