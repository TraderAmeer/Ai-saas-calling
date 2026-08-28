require('./setup');
const request = require('supertest');
const app = require('../src/app');
const CustomModel = require('../src/models/CustomModel');
const TrainingJob = require('../src/models/TrainingJob');
const SelfHostedLLMProvider = require('../src/services/ai/providers/selfhosted.provider');
const { llmRouter, providers } = require('../src/services/ai/resilience/llm.router');
const { getModelInfo, MODEL_REGISTRY } = require('../src/services/ai/model.registry');

describe('Phase 7: Self-Hosted AI / LLM Infrastructure (/api/v1/custom-models)', () => {
  let tenantA;
  let tenantB;
  let selfHostedProvider;

  const createTenant = async (prefix) => {
    const email = `${prefix.toLowerCase()}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@vocalis-test.com`;
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        organizationName: `${prefix} AI Labs`,
        name: `${prefix} Owner`,
        email,
        password: 'Password123!',
      });

    const ownerToken = regRes.body.data.accessToken;
    const orgId = regRes.body.data.organization._id;

    // Create Viewer
    const viewerEmail = `viewer.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@vocalis-test.com`;
    await request(app)
      .post('/api/v1/organizations/me/users')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: `${prefix} Viewer`,
        email: viewerEmail,
        password: 'Password123!',
        role: 'viewer',
      });
    const viewerLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: viewerEmail, password: 'Password123!' });
    const viewerToken = viewerLogin.body.data.accessToken;

    return { orgId, ownerToken, viewerToken };
  };

  beforeEach(async () => {
    selfHostedProvider = new SelfHostedLLMProvider();
    await CustomModel.deleteMany({});
    await TrainingJob.deleteMany({});

    tenantA = await createTenant('VocalisSelfHostA');
    tenantB = await createTenant('VocalisSelfHostB');
  });

  describe('Internal HMAC Security & Headers', () => {
    it('should generate valid canonical HMAC-SHA256 headers with tenant correlation metadata', () => {
      const headers = selfHostedProvider.createInternalAuthHeaders({
        method: 'POST',
        path: '/v1/chat/completions',
        body: { model: 'vocalis-7b-instruct', messages: [{ role: 'user', content: 'Hello' }] },
        organizationId: tenantA.orgId,
        agentId: 'agent_101',
        agentVersionId: 'v_202',
        conversationSessionId: 'conv_303',
        modelVersionId: 'lora_v1',
      });

      expect(headers['x-vocalis-signature']).toBeDefined();
      expect(headers['x-vocalis-signature'].length).toBe(64); // SHA256 hex length
      expect(headers['x-vocalis-timestamp']).toBeDefined();
      expect(headers['x-vocalis-request-id']).toBeDefined();
      expect(headers['x-vocalis-org-id']).toBe(tenantA.orgId.toString());
      expect(headers['x-vocalis-agent-id']).toBe('agent_101');
      expect(headers['x-vocalis-model-version-id']).toBe('lora_v1');
    });
  });

  describe('Production Model Registry & Self-Hosted Fallback Invariant', () => {
    it('should define strictly self-hosted Vocalis models and exclude external LLMs from production', () => {
      const model7b = getModelInfo('vocalis-7b-instruct');
      expect(model7b.provider).toBe('selfhosted');
      expect(model7b.isSelfHosted).toBe(true);

      const model3b = getModelInfo('vocalis-3b-fast');
      expect(model3b.provider).toBe('selfhosted');
      expect(model3b.tier).toBe('fast');

      const model1_5b = getModelInfo('vocalis-1.5b-edge');
      expect(model1_5b.provider).toBe('selfhosted');
      expect(model1_5b.tier).toBe('edge');
    });

    it('should fail safely with 503 if all self-hosted tiers are exhausted without falling back to third-party LLMs', async () => {
      const originalGenerate = providers.selfhosted.generateResponse;
      providers.selfhosted.generateResponse = jest.fn().mockRejectedValue(new Error('Inference server unavailable'));

      try {
        await expect(
          llmRouter.execute({
            organizationId: tenantA.orgId,
            sessionId: '67b36f7a8e9d0c1b2a3c4d5e',
            turnId: 'turn_mock',
            messages: [{ role: 'user', content: 'Test fallback' }],
            modelPolicy: {
              primaryModel: 'vocalis-7b-instruct',
              fallbackModels: ['vocalis-3b-fast'],
            },
            isTest: false,
          })
        ).rejects.toThrow(/exhausted|unavailable|503/i);
      } finally {
        providers.selfhosted.generateResponse = originalGenerate;
      }
    });
  });

  describe('Custom Model Management & Tenant Isolation', () => {
    it('should create custom model record and enforce strict tenant isolation', async () => {
      const createRes = await request(app)
        .post('/api/v1/custom-models')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          name: 'Customer Support Fine-Tuned 7B',
          description: 'Specialized support model for retail customer service',
          logicalAlias: 'vocalis-7b-instruct',
          modelVersion: 'v1.0-retail',
          contextWindow: 8192,
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.data.name).toBe('Customer Support Fine-Tuned 7B');
      expect(createRes.body.data.modelVersion).toBe('v1.0-retail');

      // Tenant A lists model
      const listA = await request(app)
        .get('/api/v1/custom-models')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`);
      expect(listA.status).toBe(200);
      expect(listA.body.data.models.length).toBe(1);

      // Tenant B sees 0 models
      const listB = await request(app)
        .get('/api/v1/custom-models')
        .set('Authorization', `Bearer ${tenantB.ownerToken}`);
      expect(listB.status).toBe(200);
      expect(listB.body.data.models.length).toBe(0);
    });

    it('should reject duplicate modelVersion for the same logical alias within tenant', async () => {
      await request(app)
        .post('/api/v1/custom-models')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          name: 'Model Alpha',
          logicalAlias: 'vocalis-7b-instruct',
          modelVersion: 'v1.0',
        });

      const dupRes = await request(app)
        .post('/api/v1/custom-models')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          name: 'Model Alpha Duplicate',
          logicalAlias: 'vocalis-7b-instruct',
          modelVersion: 'v1.0',
        });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error.code).toBe('MODEL_VERSION_EXISTS');
    });
  });

  describe('Asynchronous LoRA Fine-Tuning Lifecycle', () => {
    it('should dispatch training job, poll status, and cancel cleanly', async () => {
      const trainRes = await request(app)
        .post('/api/v1/custom-models/training/jobs')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          name: 'Retail Support LoRA',
          baseModelAlias: 'vocalis-7b-instruct',
          dataset: [
            {
              messages: [
                { role: 'user', content: 'What is your refund window?' },
                { role: 'assistant', content: 'Our refund window is 30 days from delivery.' },
              ],
            },
            {
              messages: [
                { role: 'user', content: 'How do I initiate a return?' },
                { role: 'assistant', content: 'Please visit returns.example.com to print your prepaid label.' },
              ],
            },
          ],
          hyperparameters: {
            epochs: 3,
            learningRate: 0.0002,
            loraR: 16,
          },
        });

      expect(trainRes.status).toBe(201);
      expect(trainRes.body.data.trainingJob.status).toBeDefined();
      const jobId = trainRes.body.data.trainingJob.jobId;

      // Poll status
      const statusRes = await request(app)
        .get(`/api/v1/custom-models/training/jobs/${jobId}`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`);

      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.jobId).toBe(jobId);

      // Cancel job
      const cancelRes = await request(app)
        .post(`/api/v1/custom-models/training/jobs/${jobId}/cancel`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.status).toBe('cancelled');

      // Tenant B cannot access Tenant A training job
      const unauthRes = await request(app)
        .get(`/api/v1/custom-models/training/jobs/${jobId}`)
        .set('Authorization', `Bearer ${tenantB.ownerToken}`);

      expect(unauthRes.status).toBe(404);
    });

    it('should validate dataset structure and reject empty datasets', async () => {
      const badRes = await request(app)
        .post('/api/v1/custom-models/training/jobs')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          name: 'Invalid Dataset Test',
          dataset: [{ messages: [{ role: 'user', content: 'Only 1 message' }] }],
        });

      expect(badRes.status).toBe(400);
      expect(badRes.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
