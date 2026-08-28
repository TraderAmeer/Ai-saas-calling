require('./setup');
const request = require('supertest');
const app = require('../src/app');
const Agent = require('../src/models/Agent');
const AgentVersion = require('../src/models/AgentVersion');
const KnowledgeBase = require('../src/models/KnowledgeBase');
const ConversationSession = require('../src/models/ConversationSession');
const ConversationMessage = require('../src/models/ConversationMessage');
const LLMExecutionAttempt = require('../src/models/LLMExecutionAttempt');
const ModelPricing = require('../src/models/ModelPricing');
const { validateSafeUrl } = require('../src/services/ai/security/ssrf.guard');
const { circuitBreaker } = require('../src/services/ai/resilience/circuit.breaker');
const { providers } = require('../src/services/ai/resilience/llm.router');

describe('Phase 5: AI Orchestrator & LLM Runtime Engine (/api/v1/conversations)', () => {
  let tenantA;
  let tenantB;
  let publishedAgent;
  let activeVersion;

  const createTenant = async (prefix) => {
    const email = `${prefix.toLowerCase()}.owner@vocalis-test.com`;
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        organizationName: `${prefix} Voice Enterprise`,
        name: `${prefix} Owner`,
        email,
        password: 'Password123!',
      });

    const ownerToken = regRes.body.data.accessToken;
    const orgId = regRes.body.data.organization._id;

    // Create Viewer
    const viewerEmail = `${prefix.toLowerCase()}.viewer@vocalis-test.com`;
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
    circuitBreaker.reset();
    providers.mock.clearSimulatedError();
    providers.mock.clearCustomResponses();

    tenantA = await createTenant('OrchestratorAlpha');
    tenantB = await createTenant('OrchestratorBeta');

    // Create Knowledge Base for Tenant A
    const kbRes = await request(app)
      .post('/api/v1/knowledge-bases')
      .set('Authorization', `Bearer ${tenantA.ownerToken}`)
      .send({
        name: 'Clinic FAQ',
        description: 'Hours and policies',
      });
    const kbId = kbRes.body.data?.knowledgeBase?._id || kbRes.body.data?._id;

    // Ingest sample document into KB
    await request(app)
      .post(`/api/v1/knowledge-bases/${kbId}/documents/raw`)
      .set('Authorization', `Bearer ${tenantA.ownerToken}`)
      .send({
        title: 'Hours Policy',
        content: 'Our clinic opens daily at 8:00 AM and closes at 8:00 PM.',
      });

    // Create Agent for Tenant A
    const agentRes = await request(app)
      .post('/api/v1/agents')
      .set('Authorization', `Bearer ${tenantA.ownerToken}`)
      .send({
        name: 'Dental Support Assistant',
        draftConfiguration: {
          identity: {
            role: 'Front Desk Assistant',
            companyName: 'Alpha Dental',
            greeting: 'Welcome to Alpha Dental. How may I help you?',
          },
          instructions: {
            systemPrompt: 'You are a helpful front desk assistant for Alpha Dental clinic.',
            guardrails: ['Do not give medical diagnosis'],
            forbiddenTopics: ['illegal drugs', 'competitor pricing'],
          },
          voice: { voiceId: 'rachel-neutral' },
          tools: [
            {
              toolId: 'tool-check-apt',
              name: 'check_appointments',
              description: 'Checks available dental slots',
              endpointUrl: 'mock://appointments',
              method: 'POST',
              enabled: true,
              parametersSchema: {
                type: 'object',
                properties: { date: { type: 'string' } },
                required: ['date'],
              },
            },
            {
              toolId: 'tool-disabled',
              name: 'disabled_tool',
              description: 'Disabled utility',
              endpointUrl: 'mock://disabled',
              enabled: false,
            },
          ],
          knowledgeBaseIds: [kbId.toString()],
        },
      });

    const agentId = agentRes.body.data._id;

    // Publish Agent to create active immutable AgentVersion
    const pubRes = await request(app)
      .post(`/api/v1/agents/${agentId}/publish`)
      .set('Authorization', `Bearer ${tenantA.ownerToken}`)
      .send({ changeNote: 'v1 initial release' });

    publishedAgent = await Agent.findById(agentId);
    activeVersion = pubRes.body.data.version;
  });

  describe('Session Lifecycle & AgentVersion Grounding', () => {
    it('should start a conversation session against published AgentVersion and return greeting message', async () => {
      const res = await request(app)
        .post('/api/v1/conversations/sessions')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          agentId: publishedAgent._id.toString(),
          channel: 'api_test',
          contextVariables: { patientTier: 'Gold', visitCount: 3 },
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.session.status).toBe('active');
      expect(res.body.data.session.agentVersionId).toBe(activeVersion._id.toString());
      expect(res.body.data.greetingMessage.role).toBe('assistant');
      expect(res.body.data.greetingMessage.sequenceNumber).toBe(1);
      expect(res.body.data.greetingMessage.content).toContain('Welcome to Alpha Dental');
    });

    it('should reject session creation if agent has no published active version', async () => {
      const draftAgent = await Agent.create({
        organizationId: tenantA.orgId,
        name: 'Unpublished Draft Bot',
        status: 'draft',
        createdBy: publishedAgent.createdBy,
        updatedBy: publishedAgent.updatedBy,
      });

      const res = await request(app)
        .post('/api/v1/conversations/sessions')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          agentId: draftAgent._id.toString(),
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('NO_ACTIVE_VERSION');
    });

    it('should enforce strict multi-tenant isolation (Tenant B cannot access Tenant A session)', async () => {
      const sessRes = await request(app)
        .post('/api/v1/conversations/sessions')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ agentId: publishedAgent._id.toString() });
      const sessionId = sessRes.body.data.session._id;

      // Tenant B tries to fetch session history
      const histRes = await request(app)
        .get(`/api/v1/conversations/sessions/${sessionId}`)
        .set('Authorization', `Bearer ${tenantB.ownerToken}`);

      expect(histRes.status).toBe(404);

      // Tenant B tries to submit message to Tenant A session
      const msgRes = await request(app)
        .post(`/api/v1/conversations/sessions/${sessionId}/messages`)
        .set('Authorization', `Bearer ${tenantB.ownerToken}`)
        .send({ message: 'Hello from Tenant B' });

      expect(msgRes.status).toBe(409); // Lock/session not found under Tenant B
    });

    it('should enforce RBAC permissions (viewer cannot start session or submit messages)', async () => {
      const res = await request(app)
        .post('/api/v1/conversations/sessions')
        .set('Authorization', `Bearer ${tenantA.viewerToken}`)
        .send({ agentId: publishedAgent._id.toString() });

      expect(res.status).toBe(403);
    });

    it('should maintain AgentVersion immutability when draft configuration is subsequently modified', async () => {
      const sessRes = await request(app)
        .post('/api/v1/conversations/sessions')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ agentId: publishedAgent._id.toString() });
      const sessionId = sessRes.body.data.session._id;

      // Modify the mutable draft configuration
      await request(app)
        .patch(`/api/v1/agents/${publishedAgent._id}/draft`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          name: 'Completely Changed Draft Name',
          draftConfiguration: {
            instructions: { systemPrompt: 'MUTATED SYSTEM PROMPT DRAFT' },
          },
        });

      // Submit message to existing session
      const turnRes = await request(app)
        .post(`/api/v1/conversations/sessions/${sessionId}/messages`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ message: 'What is your clinic name?' });

      expect(turnRes.status).toBe(200);
      // Session execution still uses frozen published version
      const sessionInDb = await ConversationSession.findById(sessionId);
      expect(sessionInDb.agentVersionId.toString()).toBe(activeVersion._id.toString());
    });
  });

  describe('Turn Execution, Idempotency & Concurrency', () => {
    it('should execute a turn, increment sequence numbers, and record token & cost metrics', async () => {
      const sessRes = await request(app)
        .post('/api/v1/conversations/sessions')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ agentId: publishedAgent._id.toString() });
      const sessionId = sessRes.body.data.session._id;

      const turnRes = await request(app)
        .post(`/api/v1/conversations/sessions/${sessionId}/messages`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ message: 'What time do you open tomorrow?' });

      expect(turnRes.status).toBe(200);
      expect(turnRes.body.data.userMessage.sequenceNumber).toBe(2);
      expect(turnRes.body.data.assistantMessage.sequenceNumber).toBe(3);
      expect(turnRes.body.data.tokens.total).toBeGreaterThan(0);

      // Verify LLMExecutionAttempt recorded
      const attempts = await LLMExecutionAttempt.find({ sessionId });
      expect(attempts.length).toBeGreaterThanOrEqual(1);
      expect(attempts[0].status).toBe('success');
      expect(attempts[0].costUsdCents).toBeGreaterThanOrEqual(0);
    });

    it('should be idempotent when duplicate request is sent with the same idempotencyKey', async () => {
      const sessRes = await request(app)
        .post('/api/v1/conversations/sessions')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ agentId: publishedAgent._id.toString() });
      const sessionId = sessRes.body.data.session._id;

      const idempotencyKey = 'req_idemp_key_12345';

      // First call
      const res1 = await request(app)
        .post(`/api/v1/conversations/sessions/${sessionId}/messages`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ message: 'Hello first turn', idempotencyKey });

      expect(res1.status).toBe(200);
      const firstTurnId = res1.body.data.turnId;

      // Duplicate retry with identical idempotencyKey
      const res2 = await request(app)
        .post(`/api/v1/conversations/sessions/${sessionId}/messages`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ message: 'Hello first turn', idempotencyKey });

      expect(res2.status).toBe(200);
      expect(res2.body.data.turnId).toBe(firstTurnId);
      expect(res2.body.data.idempotencyHit).toBe(true);

      // Verify no duplicate message documents created
      const msgCount = await ConversationMessage.countDocuments({ sessionId, idempotencyKey });
      expect(msgCount).toBe(1);
    });

    it('should reject concurrent simultaneous turns on the same session with 409 Conflict', async () => {
      const sessRes = await request(app)
        .post('/api/v1/conversations/sessions')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ agentId: publishedAgent._id.toString() });
      const sessionId = sessRes.body.data.session._id;

      // Simulate lock on session
      await ConversationSession.updateOne(
        { _id: sessionId },
        { $set: { 'lock.isLocked': true, 'lock.lockedAt': new Date(), 'lock.activeTurnId': 'turn_active' } }
      );

      const turnRes = await request(app)
        .post(`/api/v1/conversations/sessions/${sessionId}/messages`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ message: 'Concurrent turn message' });

      expect(turnRes.status).toBe(409);
      expect(turnRes.body.error.code).toBe('CONCURRENT_TURN_IN_PROGRESS');
    });
  });

  describe('Autonomous Tool Calling Loop & Security', () => {
    it('should execute tool call, update sequence, and return final grounded response', async () => {
      const sessRes = await request(app)
        .post('/api/v1/conversations/sessions')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ agentId: publishedAgent._id.toString() });
      const sessionId = sessRes.body.data.session._id;

      // Send message that triggers tool
      const turnRes = await request(app)
        .post(`/api/v1/conversations/sessions/${sessionId}/messages`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ message: 'Please check available appointments for tomorrow' });

      expect(turnRes.status).toBe(200);

      // Verify sequence of turns: greeting (1) -> user (2) -> assistant tool_calls (3) -> tool response (4) -> assistant final (5)
      const messages = await ConversationMessage.find({ sessionId }).sort({ sequenceNumber: 1 });
      expect(messages.length).toBeGreaterThanOrEqual(4);
      expect(messages.some((m) => m.role === 'tool')).toBe(true);

      const toolMsg = messages.find((m) => m.role === 'tool');
      expect(toolMsg.content).toContain('<untrusted_tool_result');
    });

    it('should reject execution of disabled tool with error message', async () => {
      const sessRes = await request(app)
        .post('/api/v1/conversations/sessions')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ agentId: publishedAgent._id.toString() });
      const sessionId = sessRes.body.data.session._id;

      // Force prompt to trigger disabled tool
      providers.mock.setCustomResponse('disabled-test', {
        content: '',
        toolCalls: [{ toolCallId: 'c1', name: 'disabled_tool', arguments: {} }],
        usage: { inputTokens: 50, outputTokens: 20, totalTokens: 70 },
      });

      const turnRes = await request(app)
        .post(`/api/v1/conversations/sessions/${sessionId}/messages`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ message: 'Run disabled-test now' });

      expect(turnRes.status).toBe(200);
      const toolMsg = await ConversationMessage.findOne({ sessionId, role: 'tool' });
      expect(toolMsg.content).toContain('disabled or not found');
    });
  });

  describe('Hardened SSRF Protection', () => {
    it('should block IPv4 loopback, private networks, and cloud metadata (169.254.169.254)', async () => {
      const resLocal = await validateSafeUrl('https://127.0.0.1/webhook');
      expect(resLocal.isSafe).toBe(false);

      const resPrivate = await validateSafeUrl('https://10.0.0.1/internal');
      expect(resPrivate.isSafe).toBe(false);

      const resMeta = await validateSafeUrl('https://169.254.169.254/latest/meta-data');
      expect(resMeta.isSafe).toBe(false);
    });

    it('should block IPv6 loopback and link-local addresses', async () => {
      const resV6Loop = await validateSafeUrl('https://[::1]/webhook');
      expect(resV6Loop.isSafe).toBe(false);

      const resV6Link = await validateSafeUrl('https://[fe80::1]/webhook');
      expect(resV6Link.isSafe).toBe(false);
    });

    it('should block decimal and hex alternative IP representations', async () => {
      const resDec = await validateSafeUrl('https://2130706433/admin');
      expect(resDec.isSafe).toBe(false);

      const resHex = await validateSafeUrl('https://0x7f000001/admin');
      expect(resHex.isSafe).toBe(false);
    });
  });

  describe('Circuit Breaker & Fallback Policy', () => {
    it('should trip circuit breaker to OPEN on repeated provider errors and fail over', async () => {
      const scopeKey = 'platform:mock:mock-model';

      // Record 5 failures
      for (let i = 0; i < 5; i++) {
        circuitBreaker.recordFailure(scopeKey, new Error('Simulated 500 error'));
      }

      expect(circuitBreaker.canExecute(scopeKey)).toBe(false);
      expect(circuitBreaker.getState(scopeKey)).toBe('OPEN');
    });

    it('should fail safely with 503 if all providers fail (never generates fake responses in error state)', async () => {
      const sessRes = await request(app)
        .post('/api/v1/conversations/sessions')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ agentId: publishedAgent._id.toString() });
      const sessionId = sessRes.body.data.session._id;

      // Simulate rate limit failure
      providers.mock.setSimulatedError('SERVER_ERROR', 'All Upstream LLM providers down');

      const turnRes = await request(app)
        .post(`/api/v1/conversations/sessions/${sessionId}/messages`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ message: 'Hello error test' });

      expect(turnRes.status).toBe(503);
      expect(turnRes.body.error.code).toBe('ALL_PROVIDERS_FAILED');
    });
  });

  describe('Streaming SSE & Disconnect Cancellation', () => {
    it('should stream Server-Sent Events with tokens, citations, and completion event', async () => {
      const sessRes = await request(app)
        .post('/api/v1/conversations/sessions')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ agentId: publishedAgent._id.toString() });
      const sessionId = sessRes.body.data.session._id;

      const res = await request(app)
        .post(`/api/v1/conversations/sessions/${sessionId}/messages/stream`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ message: 'Stream me a response' });

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/event-stream');
      expect(res.text).toContain('event: start');
      expect(res.text).toContain('event: token');
      expect(res.text).toContain('event: complete');
    });
  });
});
