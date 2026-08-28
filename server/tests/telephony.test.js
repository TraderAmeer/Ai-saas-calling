require('./setup');
const request = require('supertest');
const app = require('../src/app');
const Agent = require('../src/models/Agent');
const AgentVersion = require('../src/models/AgentVersion');
const PhoneNumber = require('../src/models/PhoneNumber');
const CallSession = require('../src/models/CallSession');
const CallEvent = require('../src/models/CallEvent');
const { telephonyProviders } = require('../src/services/telephony/providers');
const { sttProviders } = require('../src/services/telephony/stt');
const { ttsProviders } = require('../src/services/telephony/tts');
const { VoiceSession, TURN_STATES } = require('../src/services/telephony/voice.session');

describe('Phase 6: Real-Time Voice & Telephony Engine (/api/v1/telephony)', () => {
  let tenantA;
  let tenantB;
  let publishedAgent;
  let activeVersion;
  let provisionedNumberA;
  let currentPhoneNumber;

  const createTenant = async (prefix) => {
    const email = `${prefix.toLowerCase()}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@vocalis-test.com`;
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        organizationName: `${prefix} Telecom Corp`,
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
    telephonyProviders.mock.clearSimulatedError();
    sttProviders.mock.clearSimulation();
    ttsProviders.mock.clearSimulation();

    await PhoneNumber.deleteMany({});
    await CallSession.deleteMany({});
    await CallEvent.deleteMany({});

    tenantA = await createTenant('TelephonyAlpha');
    tenantB = await createTenant('TelephonyBeta');

    // Create and publish Agent for Tenant A
    const agentRes = await request(app)
      .post('/api/v1/agents')
      .set('Authorization', `Bearer ${tenantA.ownerToken}`)
      .send({
        name: 'Concierge Voice Bot',
        draftConfiguration: {
          identity: {
            role: 'Support Bot',
            greeting: 'Thank you for calling Alpha Concierge. How may I direct your call?',
          },
          instructions: {
            systemPrompt: 'You are an AI voice assistant for Alpha Concierge.',
          },
          voice: {
            voiceId: 'rachel-neutral',
            speed: 1.0,
            pitch: 0.0,
          },
        },
      });

    const agentId = agentRes.body.data._id;

    const pubRes = await request(app)
      .post(`/api/v1/agents/${agentId}/publish`)
      .set('Authorization', `Bearer ${tenantA.ownerToken}`)
      .send({ changeNote: 'Initial release' });

    publishedAgent = await Agent.findById(agentId);
    activeVersion = pubRes.body.data.version;

    currentPhoneNumber = `+1202555${Math.floor(Math.random() * 8999 + 1000)}`;

    // Provision Phone Number for Tenant A
    const provRes = await request(app)
      .post('/api/v1/telephony/numbers/provision')
      .set('Authorization', `Bearer ${tenantA.ownerToken}`)
      .send({
        phoneNumber: currentPhoneNumber,
        countryCode: 'US',
        assignedAgentId: publishedAgent._id.toString(),
        configuration: { recordCalls: true },
      });

    provisionedNumberA = provRes.body.data;
  });

  describe('Phone Number Management & Tenant Isolation', () => {
    it('should list provisioned phone numbers for the authenticated tenant only', async () => {
      const res = await request(app)
        .get('/api/v1/telephony/numbers')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.numbers.length).toBe(1);
      expect(res.body.data.numbers[0].phoneNumber).toBe(currentPhoneNumber);

      // Tenant B sees empty numbers list
      const resB = await request(app)
        .get('/api/v1/telephony/numbers')
        .set('Authorization', `Bearer ${tenantB.ownerToken}`);

      expect(resB.status).toBe(200);
      expect(resB.body.data.numbers.length).toBe(0);
    });

    it('should validate E.164 phone numbers and reject invalid formats', async () => {
      const res = await request(app)
        .post('/api/v1/telephony/numbers/provision')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          phoneNumber: 'invalid-number-format',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should update phone number assignment and release a number safely', async () => {
      const updateRes = await request(app)
        .patch(`/api/v1/telephony/numbers/${provisionedNumberA._id}`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          assignedAgentId: null,
          configuration: { whisperMessage: 'Connecting...' },
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.status).toBe('available');
      expect(updateRes.body.data.assignedAgentId).toBeNull();

      // Release number
      const delRes = await request(app)
        .delete(`/api/v1/telephony/numbers/${provisionedNumberA._id}`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`);

      expect(delRes.status).toBe(200);
      expect(delRes.body.success).toBe(true);
    });
  });

  describe('Inbound Call Flow & Webhook Security', () => {
    it('should verify webhook signature, reject invalid signatures, and process verified inbound call', async () => {
      // 1. Rejected on invalid signature
      const badRes = await request(app)
        .post('/api/v1/telephony/webhooks/mock/inbound')
        .set('x-telephony-signature', 'forged_signature')
        .send({
          To: currentPhoneNumber,
          From: '+14155552671',
          CallSid: `mock_inbound_call_${Date.now()}`,
        });

      expect(badRes.status).toBe(401);
      expect(badRes.body.error.code).toBe('INVALID_WEBHOOK_SIGNATURE');

      // 2. Accepted on valid signature
      const okRes = await request(app)
        .post('/api/v1/telephony/webhooks/mock/inbound')
        .set('x-telephony-signature', 'valid_test_signature')
        .send({
          To: currentPhoneNumber,
          From: '+14155552671',
          CallSid: `mock_inbound_call_${Date.now()}`,
        });

      expect(okRes.status).toBe(200);
      expect(okRes.headers['content-type']).toContain('text/xml');
      expect(okRes.text).toContain('<Response>');
      expect(okRes.text).toContain('<Stream');

      // Verify CallSession persisted
      const call = await CallSession.findOne({ toNumber: currentPhoneNumber });
      expect(call).toBeDefined();
      expect(call.direction).toBe('inbound');
      expect(call.agentVersionId.toString()).toBe(activeVersion._id.toString());
    });

    it('should reject inbound call to unallocated or unassigned phone numbers', async () => {
      const res = await request(app)
        .post('/api/v1/telephony/webhooks/mock/inbound')
        .set('x-telephony-signature', 'valid_test_signature')
        .send({
          To: '+19995550199', // Non-existent number
          From: '+14155552671',
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NUMBER_UNALLOCATED');
    });
  });

  describe('Outbound Calling & Idempotency', () => {
    it('should initiate outbound call, resolve published version, and enforce idempotency', async () => {
      const idempotencyKey = `outbound_idemp_${Date.now()}`;

      // First call
      const res1 = await request(app)
        .post('/api/v1/telephony/calls')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          agentId: publishedAgent._id.toString(),
          fromNumberId: provisionedNumberA._id.toString(),
          toNumber: '+14155558900',
          contextVariables: { customerTier: 'Platinum' },
          idempotencyKey,
        });

      expect(res1.status).toBe(201);
      expect(res1.body.data.call.status).toBe('ringing');
      expect(res1.body.data.call.direction).toBe('outbound');
      const firstCallId = res1.body.data.call._id;

      // Duplicate retry with same idempotency key
      const res2 = await request(app)
        .post('/api/v1/telephony/calls')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          agentId: publishedAgent._id.toString(),
          fromNumberId: provisionedNumberA._id.toString(),
          toNumber: '+14155558900',
          idempotencyKey,
        });

      expect(res2.status).toBe(201);
      expect(res2.body.data.call._id).toBe(firstCallId);
      expect(res2.body.data.idempotencyHit).toBe(true);

      // Verify no duplicate CallSession records
      const callCount = await CallSession.countDocuments({ organizationId: tenantA.orgId, idempotencyKey });
      expect(callCount).toBe(1);
    });

    it('should reject outbound call for unpublished agents (draft only)', async () => {
      const draftAgent = await Agent.create({
        organizationId: tenantA.orgId,
        name: 'Draft Only Bot',
        status: 'draft',
        createdBy: publishedAgent.createdBy,
        updatedBy: publishedAgent.updatedBy,
      });

      const res = await request(app)
        .post('/api/v1/telephony/calls')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          agentId: draftAgent._id.toString(),
          fromNumberId: provisionedNumberA._id.toString(),
          toNumber: '+14155558900',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('NO_ACTIVE_VERSION');
    });
  });

  describe('VoiceSession & Real-Time Pipeline', () => {
    it('should coordinate STT -> Phase 5 Orchestrator -> TTS loop and handle barge-in interruption', async () => {
      const outCallRes = await request(app)
        .post('/api/v1/telephony/calls')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          agentId: publishedAgent._id.toString(),
          fromNumberId: provisionedNumberA._id.toString(),
          toNumber: '+14155558900',
        });

      const callSession = outCallRes.body.data.call;

      const voiceSession = new VoiceSession({
        callSessionId: callSession._id,
        organizationId: tenantA.orgId,
        agent: publishedAgent,
        agentVersion: activeVersion,
        conversationSessionId: callSession.conversationSessionId,
      });

      let audioChunksSent = 0;
      voiceSession.on('audio_out', () => {
        audioChunksSent++;
      });

      // Start voice session
      await voiceSession.start({ sendGreeting: true });
      expect(voiceSession.turnState).toBe(TURN_STATES.LISTENING);

      // Simulate incoming caller speech
      sttProviders.mock.setSimulatedTranscript('What services do you provide?');
      voiceSession.handleIncomingAudio(Buffer.alloc(320, 0x00));
      await voiceSession.sttStream.closeStream();

      expect(voiceSession.metrics.turnCount).toBeGreaterThanOrEqual(1);
      expect(audioChunksSent).toBeGreaterThan(0);

      // Test Barge-in interruption
      voiceSession.setTurnState(TURN_STATES.SPEAKING);
      voiceSession.handleIncomingAudio(Buffer.alloc(320, 0x00));

      expect(voiceSession.metrics.interruptionsCount).toBe(1);
      expect(voiceSession.turnState).toBe(TURN_STATES.LISTENING);

      await voiceSession.terminate('caller_hangup');
      expect(voiceSession.turnState).toBe(TURN_STATES.COMPLETED);
    });
  });

  describe('Call Lifecycle, Events & Analytics', () => {
    it('should track call events, calculate usage costs, and isolate analytics by tenant', async () => {
      const callRes = await request(app)
        .post('/api/v1/telephony/calls')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          agentId: publishedAgent._id.toString(),
          fromNumberId: provisionedNumberA._id.toString(),
          toNumber: '+14155558900',
        });
      const callId = callRes.body.data.call._id;
      const providerCallId = callRes.body.data.call.providerCallId;

      // Simulate completed status callback from carrier
      await request(app)
        .post('/api/v1/telephony/webhooks/mock/status')
        .set('x-telephony-signature', 'valid_test_signature')
        .send({
          CallSid: providerCallId,
          CallStatus: 'completed',
          CallDuration: '120', // 2 minutes
        });

      // Fetch call details
      const detailRes = await request(app)
        .get(`/api/v1/telephony/calls/${callId}`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`);

      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.status).toBe('completed');
      expect(detailRes.body.data.durationSeconds).toBe(120);
      expect(detailRes.body.data.cost.telephonyCostCents).toBeGreaterThan(0);

      // Fetch events timeline
      const eventsRes = await request(app)
        .get(`/api/v1/telephony/calls/${callId}/events`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`);

      expect(eventsRes.status).toBe(200);
      expect(eventsRes.body.data.length).toBeGreaterThanOrEqual(1);

      // Analytics Overview
      const analyticsRes = await request(app)
        .get('/api/v1/telephony/analytics/overview')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`);

      expect(analyticsRes.status).toBe(200);
      expect(analyticsRes.body.data.totalCalls).toBeGreaterThanOrEqual(1);
      expect(analyticsRes.body.data.completedCalls).toBeGreaterThanOrEqual(1);

      // Tenant B sees 0 analytics
      const analyticsB = await request(app)
        .get('/api/v1/telephony/analytics/overview')
        .set('Authorization', `Bearer ${tenantB.ownerToken}`);

      expect(analyticsB.body.data.totalCalls).toBe(0);
    });
  });
});
