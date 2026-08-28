const mongoose = require('mongoose');

const modelPricingSchema = new mongoose.Schema(
  {
    provider: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    model: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    version: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    inputCostPerMillionTokensCents: {
      type: Number,
      required: true,
      min: 0,
    },
    outputCostPerMillionTokensCents: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'USD',
      uppercase: true,
      trim: true,
    },
    effectiveFrom: {
      type: Date,
      required: true,
      default: Date.now,
    },
    effectiveTo: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Unique compound index for provider + model + version
modelPricingSchema.index({ provider: 1, model: 1, version: 1 }, { unique: true });
modelPricingSchema.index({ provider: 1, model: 1, effectiveFrom: -1 });

module.exports = mongoose.model('ModelPricing', modelPricingSchema);
