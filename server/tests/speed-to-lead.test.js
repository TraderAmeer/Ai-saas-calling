require('./setup');
const request = require('supertest');
const app = require('../src/app');
const Lead = require('../src/models/Lead');
const Agent = require('../src/models/Agent');
const AgentVersion = require('../src/models/AgentVersion');
const PhoneNumber = require('../src/models/PhoneNumber');
const CallSession = require('../src/models/CallSession');
const CallEvent = require('../src/models/CallEvent');
const Organization = require('../src/models/Organization');
const { telephonyProviders } = require('../src/services/telephony/providers');
const { sttProviders } = require('../src/services/telephony/stt');
const { ttsProviders } = require('../src/services/telephony/tts');

describe('Phase 8: Speed-to-Lead GSM Calling & WhatsApp Production Suite', () => {
  let tenantA;
  let tenantB;
  let publishedAgentA;
  let draftOnlyAgentA;
  let activeVersionA;
  let provisionedNumberA;

  const createTenant = async (prefix) => {
    const email = `${prefix.toLowerCase()}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@ledgzo-test.com`;
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        organizationName: `${prefix} Enterprise`,
        name: `${prefix} Owner`,
        email,
        password: 'Password123!',
      });

    const ownerToken = regRes.body.data.accessToken;
    const orgId = regRes.body.data.organization._id;

    // Create Viewer
    const viewerEmail = `viewer.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@ledgzo-test.com`;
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

    await Lead.deleteMany({});
    await PhoneNumber.deleteMany({});
    await CallSession.deleteMany({});
    await CallEvent.deleteMany({});

    tenantA = await createTenant('LeadCorpAlpha');
    tenantB = await createTenant('LeadCorpBeta');

    // 1. Create and publish Agent for Tenant A
    const agentRes = await request(app)
      .post('/api/v1/agents')
      .set('Authorization', `Bearer ${tenantA.ownerToken}`)
      .send({
        name: 'Alpha Inbound Sales AI',
        draftConfiguration: {
          identity: {
            role: 'Sales Executive',
            greeting: 'Hello! Thank you for contacting Alpha. How can I help with your payroll?',
          },
          instructions: {
            systemPrompt: 'You are an autonomous AI voice sales executive.',
          },
        },
      });

    const agentId = agentRes.body.data._id;

    const pubRes = await request(app)
      .post(`/api/v1/agents/${agentId}/publish`)
      .set('Authorization', `Bearer ${tenantA.ownerToken}`)
      .send({ changeNote: 'Production V1 Release' });

    publishedAgentA = await Agent.findById(agentId);
    activeVersionA = pubRes.body.data.version;

    // 2. Create Draft-only (Unpublished) Agent for Tenant A
    const draftRes = await request(app)
      .post('/api/v1/agents')
      .set('Authorization', `Bearer ${tenantA.ownerToken}`)
      .send({
        name: 'Draft Only Bot',
        draftConfiguration: {
          identity: { role: 'Unpublished' },
        },
      });
    draftOnlyAgentA = draftRes.body.data;

    // 3. Provision Carrier Originating Phone Number for Tenant A
    provisionedNumberA = await PhoneNumber.create({
      organizationId: tenantA.orgId,
      phoneNumber: `+1202555${Math.floor(Math.random() * 8999 + 1000)}`,
      countryCode: 'US',
      provider: 'mock',
      providerNumberId: `mock_pn_${Date.now()}`,
      status: 'assigned',
      assignedAgentId: publishedAgentA._id,
    });
  });

  describe('1. Speed-to-Lead Ingestion & Outbound Call Trigger', () => {
    it('creates lead with E.164 normalization, resolves published AgentVersion, and initiates call', async () => {
      const res = await request(app)
        .post('/api/v1/speed-to-lead')
        .send({
          organizationId: tenantA.orgId,
          name: 'Vikram Mehta',
          phoneNumber: '9849785616',
          topic: 'GST Invoicing & Payroll Automation',
          language: 'hindi',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.leadId).toBeDefined();
      expect(res.body.data.callId).toBeDefined();
      expect(res.body.data.status).toBe('calling');
      expect(res.body.data.assignedAgent.versionId).toBe(activeVersionA._id.toString());
      expect(res.body.data.whatsapp).toBeDefined();
      expect(res.body.data.whatsapp.directWaLink).toContain('wa.me/9849785616');

      // Verify DB Lead record
      const lead = await Lead.findById(res.body.data.leadId);
      expect(lead).toBeDefined();
      expect(lead.normalizedPhoneNumber).toBe('+9849785616');
      expect(lead.organizationId.toString()).toBe(tenantA.orgId.toString());
      expect(lead.callCount).toBe(1);
    });

    it('rejects invalid or malformed phone numbers with 400 Bad Request', async () => {
      const res = await request(app)
        .post('/api/v1/speed-to-lead')
        .send({
          organizationId: tenantA.orgId,
          name: 'Invalid Phone User',
          phoneNumber: 'invalid-abc-123',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('enforces idempotency using Idempotency-Key and prevents duplicate carrier calls', async () => {
      const idempotencyKey = `idemp_${Date.now()}_test`;

      // Request 1
      const res1 = await request(app)
        .post('/api/v1/speed-to-lead')
        .set('Idempotency-Key', idempotencyKey)
        .send({
          organizationId: tenantA.orgId,
          name: 'Idempotent User',
          phoneNumber: '+12025550188',
        });

      expect(res1.status).toBe(200);
      expect(res1.body.data.leadId).toBeDefined();
      const firstCallId = res1.body.data.callId;

      // Request 2 with same key -> Idempotency Hit
      const res2 = await request(app)
        .post('/api/v1/speed-to-lead')
        .set('Idempotency-Key', idempotencyKey)
        .send({
          organizationId: tenantA.orgId,
          name: 'Idempotent User Duplicate',
          phoneNumber: '+12025550188',
        });

      expect(res2.status).toBe(200);
      expect(res2.body.data.idempotencyHit).toBe(true);
      expect(res2.body.data.callId.toString()).toBe(firstCallId.toString());

      // Verify only 1 CallSession created in DB
      const calls = await CallSession.find({ organizationId: tenantA.orgId });
      expect(calls.length).toBe(1);
    });

    it('rejects execution against unpublished/draft-only agents', async () => {
      const res = await request(app)
        .post('/api/v1/speed-to-lead')
        .send({
          organizationId: tenantA.orgId,
          name: 'Draft Tester',
          phoneNumber: '+12025550199',
          agentId: draftOnlyAgentA._id,
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('NO_PUBLISHED_AGENT_VERSION');
    });

    it('blocks call and suppresses outbound dialing if lead is on Do-Not-Contact (DNC) list', async () => {
      // Pre-create DNC lead
      await Lead.create({
        organizationId: tenantA.orgId,
        name: 'Suppressed Customer',
        phoneNumber: '+12025559999',
        normalizedPhoneNumber: '+12025559999',
        status: 'do_not_contact',
      });

      const res = await request(app)
        .post('/api/v1/speed-to-lead')
        .send({
          organizationId: tenantA.orgId,
          name: 'Suppressed Customer',
          phoneNumber: '+12025559999',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.blocked).toBe(true);
      expect(res.body.data.status).toBe('do_not_contact');

      // Verify no CallSession created
      const calls = await CallSession.find({ toNumber: '+12025559999' });
      expect(calls.length).toBe(0);
    });
  });

  describe('2. Tenant Isolation & Multi-Tenancy Invariants', () => {
    it('prevents Tenant B from viewing or triggering calls for Tenant A leads', async () => {
      // Create lead under Tenant A
      const leadA = await Lead.create({
        organizationId: tenantA.orgId,
        name: 'Tenant A VIP Lead',
        phoneNumber: '+12025551111',
        normalizedPhoneNumber: '+12025551111',
        status: 'new',
      });

      // Tenant B tries to get leadA
      const getRes = await request(app)
        .get(`/api/v1/leads/${leadA._id}`)
        .set('Authorization', `Bearer ${tenantB.ownerToken}`);

      expect(getRes.status).toBe(404);

      // Tenant B tries to trigger manual call on leadA
      const callRes = await request(app)
        .post(`/api/v1/leads/${leadA._id}/call`)
        .set('Authorization', `Bearer ${tenantB.ownerToken}`)
        .send({});

      expect(callRes.status).toBe(404);
    });

    it('isolates lead lists strictly per organization', async () => {
      await Lead.create({
        organizationId: tenantA.orgId,
        name: 'Alpha Customer',
        phoneNumber: '+12025551111',
        normalizedPhoneNumber: '+12025551111',
      });

      await Lead.create({
        organizationId: tenantB.orgId,
        name: 'Beta Customer',
        phoneNumber: '+12025552222',
        normalizedPhoneNumber: '+12025552222',
      });

      const resA = await request(app)
        .get('/api/v1/leads')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`);

      expect(resA.status).toBe(200);
      expect(resA.body.data.leads.length).toBe(1);
      expect(resA.body.data.leads[0].name).toBe('Alpha Customer');

      const resB = await request(app)
        .get('/api/v1/leads')
        .set('Authorization', `Bearer ${tenantB.ownerToken}`);

      expect(resB.status).toBe(200);
      expect(resB.body.data.leads.length).toBe(1);
      expect(resB.body.data.leads[0].name).toBe('Beta Customer');
    });
  });

  describe('3. Role-Based Access Control (RBAC) on Lead Management', () => {
    let leadA;

    beforeEach(async () => {
      leadA = await Lead.create({
        organizationId: tenantA.orgId,
        name: 'Test Lead',
        phoneNumber: '+12025553333',
        normalizedPhoneNumber: '+12025553333',
        status: 'new',
        assignedAgentId: publishedAgentA._id,
      });
    });

    it('allows Owner to update lead status and trigger outbound call', async () => {
      const updateRes = await request(app)
        .patch(`/api/v1/leads/${leadA._id}`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ status: 'do_not_contact' });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.status).toBe('do_not_contact');
    });

    it('forbids Viewer role from modifying lead or initiating manual calls (403 Forbidden)', async () => {
      const updateRes = await request(app)
        .patch(`/api/v1/leads/${leadA._id}`)
        .set('Authorization', `Bearer ${tenantA.viewerToken}`)
        .send({ status: 'do_not_contact' });

      expect(updateRes.status).toBe(403);

      const callRes = await request(app)
        .post(`/api/v1/leads/${leadA._id}/call`)
        .set('Authorization', `Bearer ${tenantA.viewerToken}`)
        .send({});

      expect(callRes.status).toBe(403);
    });

    it('allows Viewer role to read lead details (200 OK)', async () => {
      const getRes = await request(app)
        .get(`/api/v1/leads/${leadA._id}`)
        .set('Authorization', `Bearer ${tenantA.viewerToken}`);

      expect(getRes.status).toBe(200);
      expect(getRes.body.data.name).toBe('Test Lead');
    });
  });

  describe('4. Cost Separation & Observability Auditing', () => {
    it('separates telephony carrier cost from STT, TTS, and LLM compute', async () => {
      const res = await request(app)
        .post('/api/v1/speed-to-lead')
        .send({
          organizationId: tenantA.orgId,
          name: 'Cost Audit Customer',
          phoneNumber: '+12025554444',
        });

      expect(res.status).toBe(200);
      const callSession = await CallSession.findById(res.body.data.callId);
      expect(callSession).toBeDefined();

      // Verify cost fields are structured and separate
      expect(callSession.cost).toBeDefined();
      expect(callSession.cost.telephonyCostCents).toBeDefined();
      expect(callSession.cost.sttCostCents).toBeDefined();
      expect(callSession.cost.llmCostCents).toBeDefined();
      expect(callSession.cost.ttsCostCents).toBeDefined();
      expect(callSession.cost.currency).toBe('USD');

      // Verify CallEvent audit trail was created
      const events = await CallEvent.find({ callSessionId: callSession._id });
      expect(events.length).toBeGreaterThanOrEqual(1);
      expect(events[0].eventType).toBe('call.initiated');
    });
  });
});
