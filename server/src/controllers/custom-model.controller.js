const asyncHandler = require('../utils/asyncHandler');
const customModelService = require('../services/ai/custom-model.service');

/**
 * Lists custom models for a tenant
 */
const listCustomModels = asyncHandler(async (req, res) => {
  const { status, page, limit } = req.query;
  const result = await customModelService.listCustomModels({
    organizationId: req.auth.organizationId,
    status,
    page: parseInt(page, 10) || 1,
    limit: parseInt(limit, 10) || 20,
  });

  res.status(200).json({ success: true, data: result });
});

/**
 * Gets engine health & telemetry
 */
const getEngineHealth = asyncHandler(async (req, res) => {
  const health = await customModelService.getEngineHealth();
  res.status(200).json({ success: true, data: health });
});

/**
 * Creates custom model record
 */
const createCustomModel = asyncHandler(async (req, res) => {
  const model = await customModelService.createCustomModel({
    organizationId: req.auth.organizationId,
    userId: req.auth.userId,
    ...req.body,
  });

  res.status(201).json({ success: true, data: model });
});

const assignModelToAgent = asyncHandler(async (req, res) => {
  const result = await customModelService.assignModelToAgent({
    organizationId: req.auth.organizationId,
    userId: req.auth.userId,
    customModelId: req.params.id,
    agentId: req.body.agentId,
  });
  res.status(200).json({ success: true, data: result });
});

/**
 * Starts fine-tuning job
 */
const startFineTuningJob = asyncHandler(async (req, res) => {
  const result = await customModelService.startFineTuningJob({
    organizationId: req.auth.organizationId,
    userId: req.auth.userId,
    ...req.body,
  });

  res.status(201).json({ success: true, data: result });
});

/**
 * Gets fine-tuning job status
 */
const getTrainingJobStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const job = await customModelService.getTrainingJobStatus({
    organizationId: req.auth.organizationId,
    jobId: id,
  });

  res.status(200).json({ success: true, data: job });
});

/**
 * Lists fine-tuning jobs
 */
const listTrainingJobs = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const result = await customModelService.listTrainingJobs({
    organizationId: req.auth.organizationId,
    page: parseInt(page, 10) || 1,
    limit: parseInt(limit, 10) || 20,
  });

  res.status(200).json({ success: true, data: result });
});

/**
 * Cancels training job
 */
const cancelTrainingJob = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const job = await customModelService.cancelTrainingJob({
    organizationId: req.auth.organizationId,
    jobId: id,
  });

  res.status(200).json({ success: true, data: job });
});

module.exports = {
  listCustomModels,
  getEngineHealth,
  createCustomModel,
  assignModelToAgent,
  startFineTuningJob,
  getTrainingJobStatus,
  listTrainingJobs,
  cancelTrainingJob,
};
