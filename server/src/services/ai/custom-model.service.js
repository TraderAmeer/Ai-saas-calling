const crypto = require('crypto');
const CustomModel = require('../../models/CustomModel');
const TrainingJob = require('../../models/TrainingJob');
const Agent = require('../../models/Agent');
const SelfHostedLLMProvider = require('./providers/selfhosted.provider');
const AppError = require('../../utils/AppError');
const logger = require('../../utils/logger');

const selfHostedProvider = new SelfHostedLLMProvider();

class CustomModelService {
  /**
   * Lists custom models / LoRA checkpoints for a tenant
   */
  async listCustomModels({ organizationId, status, page = 1, limit = 20 }) {
    const filter = { organizationId };
    if (status) filter.status = status;

    const skip = (page - 1) * limit;
    const [models, total] = await Promise.all([
      CustomModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      CustomModel.countDocuments(filter),
    ]);

    return {
      models,
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Gets engine health and hardware telemetry from Python microservice
   */
  async getEngineHealth() {
    return selfHostedProvider.checkHealth();
  }

  /**
   * Creates / registers a custom model record
   */
  async createCustomModel({
    organizationId,
    userId,
    name,
    description,
    logicalAlias,
    baseModel,
    modelVersion,
    contextWindow,
    quantization,
  }) {
    const exists = await CustomModel.findOne({ organizationId, logicalAlias, modelVersion });
    if (exists) {
      throw new AppError(`Model version ${modelVersion} for ${logicalAlias} already exists`, 409, 'MODEL_VERSION_EXISTS');
    }

    const doc = await CustomModel.create({
      organizationId,
      createdBy: userId,
      name,
      description,
      logicalAlias,
      baseModel: baseModel || (logicalAlias === 'vocalis-3b-fast' ? 'meta-llama/Llama-3.2-3B-Instruct' : 'Qwen/Qwen2.5-7B-Instruct'),
      modelVersion,
      contextWindow: contextWindow || 8192,
      quantization: quantization || 'fp16',
      status: 'ready',
    });

    return doc;
  }

  /**
   * Dispatches a background LoRA fine-tuning training job to the Python engine
   */
  async startFineTuningJob({
    organizationId,
    userId,
    name,
    baseModelAlias = 'vocalis-7b-instruct',
    dataset,
    hyperparameters = {},
  }) {
    if (!dataset || !Array.isArray(dataset) || dataset.length < 2) {
      throw new AppError('Training dataset must contain at least 2 multi-turn dialogue examples', 400, 'INVALID_DATASET');
    }

    // Automatically normalize instruction/output or prompt/completion formats to conversational messages
    const normalizedDataset = dataset.map((item) => {
      if (item.messages && Array.isArray(item.messages)) {
        return item;
      }
      if (item.instruction && item.output) {
        return {
          messages: [
            {
              role: 'user',
              content: item.input && item.input.trim() ? `${item.instruction}\n\nContext: ${item.input}` : item.instruction,
            },
            {
              role: 'assistant',
              content: item.output,
            },
          ],
        };
      }
      if (item.prompt && item.completion) {
        return {
          messages: [
            { role: 'user', content: item.prompt },
            { role: 'assistant', content: item.completion },
          ],
        };
      }
      return item;
    });

    const jobId = `train_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    // The model version is also the engine-side, tenant-safe adapter directory name.
    const modelVersion = jobId;

    // Create CustomModel record in draft state
    const customModel = await CustomModel.create({
      organizationId,
      createdBy: userId,
      name,
      logicalAlias: baseModelAlias,
      modelVersion,
      status: 'training',
    });

    // Create TrainingJob record in queued state
    const trainingJob = await TrainingJob.create({
      organizationId,
      customModelId: customModel._id,
      jobId,
      baseModelAlias,
      status: 'queued',
      hyperparameters: {
        epochs: hyperparameters.epochs || 3,
        learningRate: hyperparameters.learningRate || 0.0002,
        loraR: hyperparameters.loraR || 16,
        loraAlpha: hyperparameters.loraAlpha || 32,
        loraDropout: hyperparameters.loraDropout || 0.05,
        batchSize: hyperparameters.batchSize || 4,
      },
      datasetMetadata: {
        totalExamples: normalizedDataset.length,
      },
      createdBy: userId,
    });

    // Dispatch to Python AI Engine asynchronously
    const path = '/v1/training/start';
    const payload = {
      job_id: jobId,
      base_model_alias: baseModelAlias,
      dataset: normalizedDataset,
      hyperparameters: trainingJob.hyperparameters,
    };

    const headers = selfHostedProvider.createInternalAuthHeaders({
      method: 'POST',
      path,
      body: payload,
      organizationId,
    });

    try {
      if (typeof fetch === 'function') {
        const res = await fetch(`${selfHostedProvider.baseUrl}${path}`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) {
          const message = await res.text().catch(() => res.statusText);
          throw new AppError(`AI engine rejected the training job: ${message}`, 502, 'AI_ENGINE_TRAINING_REJECTED');
        }
        trainingJob.status = 'preparing';
        await trainingJob.save();
      }
    } catch (dispatchErr) {
      await Promise.all([
        TrainingJob.findByIdAndUpdate(trainingJob._id, { status: 'failed', completedAt: new Date() }),
        CustomModel.findByIdAndUpdate(customModel._id, { status: 'failed' }),
      ]);
      throw dispatchErr;
    }

    return {
      trainingJob,
      customModel,
    };
  }

  async assignModelToAgent({ organizationId, userId, customModelId, agentId }) {
    const [model, agent] = await Promise.all([
      CustomModel.findOne({ _id: customModelId, organizationId, status: 'ready' }),
      Agent.findOne({ _id: agentId, organizationId }),
    ]);
    if (!model) throw new AppError('Ready LoRA adapter not found', 404, 'MODEL_NOT_FOUND');
    if (!agent) throw new AppError('Agent not found', 404, 'AGENT_NOT_FOUND');
    if (agent.status === 'archived') throw new AppError('Cannot configure an archived agent', 400, 'INVALID_AGENT_STATE');

    const draft = agent.draftConfiguration.toObject ? agent.draftConfiguration.toObject() : agent.draftConfiguration;
    agent.draftConfiguration = {
      ...draft,
      llm: { ...(draft.llm || {}), primaryModel: model.logicalAlias, modelVersionId: model.modelVersion },
    };
    agent.updatedBy = userId;
    await agent.save();
    return { agent, model };
  }

  /**
   * Polls training job status and reconciles with Python worker
   */
  async getTrainingJobStatus({ organizationId, jobId }) {
    const job = await TrainingJob.findOne({ organizationId, jobId });
    if (!job) {
      throw new AppError('Training job not found', 404, 'JOB_NOT_FOUND');
    }

    // Attempt to sync from Python engine if job is not terminal
    if (!['completed', 'failed', 'cancelled'].includes(job.status)) {
      try {
        const path = `/v1/training/status/${jobId}`;
        const headers = selfHostedProvider.createInternalAuthHeaders({
          method: 'GET',
          path,
          // GET carries no request body; sign the actual empty byte sequence.
          body: '',
          organizationId,
        });

        if (typeof fetch === 'function') {
          const res = await fetch(`${selfHostedProvider.baseUrl}${path}`, {
            headers,
            signal: AbortSignal.timeout(3000),
          });

          if (res.ok) {
            const data = await res.json();
            const remoteJob = data.job;

            if (remoteJob) {
              job.status = remoteJob.status;
              job.progressPercent = remoteJob.progress_percent;
              job.currentEpoch = remoteJob.current_epoch;
              job.lossHistory = (remoteJob.loss_history || []).map((l) => ({
                epoch: l.epoch,
                step: l.step,
                trainLoss: l.train_loss,
                timestamp: l.timestamp,
              }));
              job.evalMetrics = remoteJob.eval_metrics || job.evalMetrics;
              job.checkpointPath = remoteJob.checkpoint_path || job.checkpointPath;
              job.checkpointManifest = remoteJob.checkpoint_manifest || job.checkpointManifest;
              job.error = remoteJob.error || null;
              if (['completed', 'failed', 'cancelled'].includes(remoteJob.status)) {
                job.completedAt = remoteJob.completed_at ? new Date(remoteJob.completed_at * 1000) : new Date();
              }
              if (remoteJob.status === 'completed') {
                if (job.customModelId) {
                  await CustomModel.findByIdAndUpdate(job.customModelId, {
                    status: 'ready',
                    loraAdapterPath: remoteJob.checkpoint_path,
                    sha256: remoteJob.checkpoint_manifest?.files?.find((file) => file.filename === 'adapter_model.safetensors')?.sha256 || null,
                    evaluationMetrics: remoteJob.eval_metrics,
                  });
                }
              }
              await job.save();
            }
          }
        }
      } catch (syncErr) {
        logger.debug(`Could not sync remote training status: ${syncErr.message}`);
      }
    }

    return job;
  }

  /**
   * Lists training jobs for a tenant
   */
  async listTrainingJobs({ organizationId, page = 1, limit = 20 }) {
    const skip = (page - 1) * limit;
    const [jobs, total] = await Promise.all([
      TrainingJob.find({ organizationId }).sort({ createdAt: -1 }).skip(skip).limit(limit),
      TrainingJob.countDocuments({ organizationId }),
    ]);

    // The UI polls this list, so reconcile active jobs here rather than only on detail views.
    await Promise.all(jobs
      .filter((job) => !['completed', 'failed', 'cancelled'].includes(job.status))
      .map((job) => this.getTrainingJobStatus({ organizationId, jobId: job.jobId })));

    return {
      jobs: jobs.map((job) => job.toObject()),
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Cancels an ongoing training job
   */
  async cancelTrainingJob({ organizationId, jobId }) {
    const job = await TrainingJob.findOne({ organizationId, jobId });
    if (!job) {
      throw new AppError('Training job not found', 404, 'JOB_NOT_FOUND');
    }

    job.status = 'cancelled';
    job.completedAt = new Date();
    await job.save();

    if (job.customModelId) {
      await CustomModel.findByIdAndUpdate(job.customModelId, { status: 'archived' });
    }

    try {
      const path = `/v1/training/cancel/${jobId}`;
      const headers = selfHostedProvider.createInternalAuthHeaders({
        method: 'POST',
        path,
        // Cancel endpoint has no payload; its HMAC must match an empty request body.
        body: '',
        organizationId,
      });
      if (typeof fetch === 'function') {
        await fetch(`${selfHostedProvider.baseUrl}${path}`, {
          method: 'POST',
          headers,
          signal: AbortSignal.timeout(3000),
        });
      }
    } catch {
      // Ignore remote cancel failure
    }

    return job;
  }
}

module.exports = new CustomModelService();
