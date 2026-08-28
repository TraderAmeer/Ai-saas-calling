const mongoose = require('mongoose');

const customModelSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization ID is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Model name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    logicalAlias: {
      type: String,
      required: [true, 'Logical alias is required'],
      enum: ['vocalis-7b-instruct', 'vocalis-3b-fast', 'vocalis-1.5b-edge'],
      default: 'vocalis-7b-instruct',
      index: true,
    },
    baseModel: {
      type: String,
      required: [true, 'Base model is required'],
      default: 'Qwen/Qwen2.5-7B-Instruct',
    },
    modelVersion: {
      type: String,
      required: [true, 'Model version is required'],
      default: 'v1.0',
    },
    loraAdapterPath: {
      type: String,
      default: null,
    },
    sha256: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ['draft', 'training', 'ready', 'failed', 'archived'],
      default: 'ready',
      index: true,
    },
    contextWindow: {
      type: Number,
      default: 8192,
    },
    quantization: {
      type: String,
      enum: ['fp16', 'int8', 'int4', 'fp32'],
      default: 'fp16',
    },
    evaluationMetrics: {
      validationLoss: { type: Number, default: null },
      perplexity: { type: Number, default: null },
      benchmarkAccuracyPercent: { type: Number, default: null },
      taskCompletionScore: { type: Number, default: null },
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

// Multi-tenant indexes
customModelSchema.index({ organizationId: 1, logicalAlias: 1, modelVersion: 1 }, { unique: true });
customModelSchema.index({ organizationId: 1, status: 1 });

module.exports = mongoose.model('CustomModel', customModelSchema);
