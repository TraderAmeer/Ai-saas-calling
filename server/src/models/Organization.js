const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Organization name is required'],
      trim: true,
      maxlength: [100, 'Organization name cannot exceed 100 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Organization slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'suspended', 'cancelled'],
        message: 'Status must be active, suspended, or cancelled',
      },
      default: 'active',
      index: true,
    },
    plan: {
      type: String,
      enum: {
        values: ['starter', 'growth', 'enterprise'],
        message: 'Plan must be starter, growth, or enterprise',
      },
      default: 'starter',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

organizationSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

const Organization = mongoose.model('Organization', organizationSchema);

module.exports = Organization;
