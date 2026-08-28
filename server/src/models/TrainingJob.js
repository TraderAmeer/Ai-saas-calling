const mongoose = require('mongoose');

const trainingJobSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization ID is required'],
      index: true,
    },
    customModelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CustomModel',
      default: null,
      index: true,
    },
    jobId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    baseModelAlias: {
      type: String,
      required: true,
      enum: ['vocalis-7b-instruct', 'vocalis-3b-fast', 'vocalis-1.5b-edge'],
      default: 'vocalis-7b-instruct',
    },
    status: {
      type: String,
      enum: ['queued', 'preparing', 'training', 'evaluating', 'completed', 'failed', 'cancelled'],
      default: 'queued',
      index: true,
    },
    progressPercent: {
      type: Number,
      default: 0.0,
    },
    currentEpoch: {
      type: Number,
      default: 0,
    },
    totalEpochs: {
      type: Number,
      default: 3,
    },
    hyperparameters: {
      epochs: { type: Number, default: 3 },
      learningRate: { type: Number, default: 0.0002 },
      loraR: { type: Number, default: 16 },
      loraAlpha: { type: Number, default: 32 },
      loraDropout: { type: Number, default: 0.05 },
      batchSize: { type: Number, default: 4 },
    },
    datasetMetadata: {
      totalExamples: { type: Number, default: 0 },
      trainExamples: { type: Number, default: 0 },
      evalExamples: { type: Number, default: 0 },
      estimatedTokens: { type: Number, default: 0 },
    },
    lossHistory: [
      {
        epoch: { type: Number },
        step: { type: Number },
        trainLoss: { type: Number },
        timestamp: { type: Number },
      },
    ],
    evalMetrics: {
      validationLoss: { type: Number, default: null },
      perplexity: { type: Number, default: null },
      benchmarkAccuracyPercent: { type: Number, default: null },
      taskCompletionScore: { type: Number, default: null },
    },
    checkpointPath: {
      type: String,
      default: null,
    },
    checkpointManifest: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    error: {
      type: String,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Multi-tenant indexes
trainingJobSchema.index({ organizationId: 1, createdAt: -1 });
trainingJobSchema.index({ organizationId: 1, status: 1 });

module.exports = mongoose.model('TrainingJob', trainingJobSchema);
