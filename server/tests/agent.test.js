require('./setup');
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const Organization = require('../src/models/Organization');
const User = require('../src/models/User');
const Agent = require('../src/models/Agent');
const AgentVersion = require('../src/models/AgentVersion');
const { generateAccessToken } = require('../src/utils/tokens');

beforeEach(async () => {
  await Organization.deleteMany({});
  await User.deleteMany({});
  await Agent.deleteMany({});
  await AgentVersion.deleteMany({});
});

const setupTenant = async (name = 'Acme Corp', slug = 'acme-corp') => {
  const org = await Organization.create({ name, slug, status: 'active', plan: 'growth' });
  const owner = await User.create({
    organizationId: org._id,
    name: `${name} Owner`,
    email: `owner@${slug}.com`,
    password: 'Password123!',
    role: 'owner',
    status: 'active',
  });
  const admin = await User.create({
    organizationId: org._id,
    name: `${name} Admin`,
    email: `admin@${slug}.com`,
    password: 'Password123!',
    role: 'admin',
    status: 'active',
  });
  const manager = await User.create({
    organizationId: org._id,
    name: `${name} Manager`,
    email: `manager@${slug}.com`,
    password: 'Password123!',
    role: 'manager',
    status: 'active',
  });
  const agentUser = await User.create({
    organizationId: org._id,
    name: `${name} Agent`,
    email: `agent@${slug}.com`,
    password: 'Password123!',
    role: 'agent',
    status: 'active',
  });
  const viewer = await User.create({
    organizationId: org._id,
    name: `${name} Viewer`,
    email: `viewer@${slug}.com`,
    password: 'Password123!',
    role: 'viewer',
    status: 'active',
  });

  return {
    org,
    ownerToken: generateAccessToken({ userId: owner._id, organizationId: org._id, role: 'owner' }),
    adminToken: generateAccessToken({ userId: admin._id, organizationId: org._id, role: 'admin' }),
    managerToken: generateAccessToken({ userId: manager._id, organizationId: org._id, role: 'manager' }),
    agentToken: generateAccessToken({ userId: agentUser._id, organizationId: org._id, role: 'agent' }),
    viewerToken: generateAccessToken({ userId: viewer._id, organizationId: org._id, role: 'viewer' }),
    owner,
    admin,
    manager,
    agentUser,
    viewer,
  };
};

describe('AI Agent Builder API (/api/v1/agents)', () => {
  describe('CRUD & Lifecycle Operations', () => {
    it('should create an agent in draft state with default configuration', async () => {
      const tenant = await setupTenant();

      const res = await request(app)
        .post('/api/v1/agents')
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({
          name: 'Customer Support Bot',
          description: 'Handles support queries and appointments',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Customer Support Bot');
      expect(res.body.data.status).toBe('draft');
      expect(res.body.data.versionCounter).toBe(0);
      expect(res.body.data.activeVersionId).toBeNull();
      expect(res.body.data.draftConfiguration.identity.role).toBe('Customer Support Representative');
      expect(res.body.data.draftConfiguration.voice.voiceId).toBe('rachel-neutral');
    });

    it('should list agents with search and status filter', async () => {
      const tenant = await setupTenant();

      await Agent.create([
        {
          organizationId: tenant.org._id,
          name: 'Sales Qualifier',
          status: 'draft',
          createdBy: tenant.owner._id,
          updatedBy: tenant.owner._id,
        },
        {
          organizationId: tenant.org._id,
          name: 'Support Agent',
          status: 'published',
          createdBy: tenant.owner._id,
          updatedBy: tenant.owner._id,
        },
        {
          organizationId: tenant.org._id,
          name: 'Old Deprecated Bot',
          status: 'archived',
          createdBy: tenant.owner._id,
          updatedBy: tenant.owner._id,
        },
      ]);

      // List active (excludes archived by default)
      const res = await request(app)
        .get('/api/v1/agents')
        .set('Authorization', `Bearer ${tenant.ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.agents.length).toBe(2);

      // Filter by search
      const searchRes = await request(app)
        .get('/api/v1/agents?search=Sales')
        .set('Authorization', `Bearer ${tenant.ownerToken}`);

      expect(searchRes.status).toBe(200);
      expect(searchRes.body.data.agents.length).toBe(1);
      expect(searchRes.body.data.agents[0].name).toBe('Sales Qualifier');
    });

    it('should update agent draft configuration', async () => {
      const tenant = await setupTenant();
      const agent = await Agent.create({
        organizationId: tenant.org._id,
        name: 'Inbound Qualifier',
        createdBy: tenant.owner._id,
        updatedBy: tenant.owner._id,
      });

      const res = await request(app)
        .patch(`/api/v1/agents/${agent._id}`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({
          name: 'Updated Inbound Qualifier',
          draftConfiguration: {
            identity: {
              role: 'Front Desk Assistant',
              companyName: 'Acme Dental',
              greeting: 'Welcome to Acme Dental, how may I help you?',
            },
            personality: {
              tone: 'empathetic',
              empathy: 90,
            },
            voice: {
              voiceId: 'marcus-deep',
              speed: 1.1,
            },
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Updated Inbound Qualifier');
      expect(res.body.data.draftConfiguration.identity.role).toBe('Front Desk Assistant');
      expect(res.body.data.draftConfiguration.personality.tone).toBe('empathetic');
      expect(res.body.data.draftConfiguration.voice.voiceId).toBe('marcus-deep');
    });
  });

  describe('Agent Versioning & Transactional Publishing', () => {
    it('should publish an agent creating an immutable AgentVersion snapshot and updating activeVersionId', async () => {
      const tenant = await setupTenant();
      const agent = await Agent.create({
        organizationId: tenant.org._id,
        name: 'Support Agent',
        draftConfiguration: {
          identity: { greeting: 'Hello! How can I help you today?' },
          instructions: { systemPrompt: 'You are a helpful AI voice assistant for customer support.' },
          voice: { voiceId: 'rachel-neutral' },
        },
        createdBy: tenant.owner._id,
        updatedBy: tenant.owner._id,
      });

      const res = await request(app)
        .post(`/api/v1/agents/${agent._id}/publish`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({ changeNote: 'Initial production release v1' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.agent.status).toBe('published');
      expect(res.body.data.agent.activeVersionNumber).toBe(1);
      expect(res.body.data.version.versionNumber).toBe(1);
      expect(res.body.data.version.status).toBe('active');
      expect(res.body.data.version.changeNote).toBe('Initial production release v1');

      // Verify immutable AgentVersion in DB
      const versionInDb = await AgentVersion.findById(res.body.data.version._id);
      expect(versionInDb).not.toBeNull();
      expect(versionInDb.configuration.instructions.systemPrompt).toBe(
        'You are a helpful AI voice assistant for customer support.'
      );
    });

    it('should reject publish if system prompt is empty or too short', async () => {
      const tenant = await setupTenant();
      const agent = await Agent.create({
        organizationId: tenant.org._id,
        name: 'Invalid Agent',
        draftConfiguration: {
          identity: { greeting: 'Hi' },
          instructions: { systemPrompt: 'short' }, // < 10 chars
          voice: { voiceId: 'rachel-neutral' },
        },
        createdBy: tenant.owner._id,
        updatedBy: tenant.owner._id,
      });

      const res = await request(app)
        .post(`/api/v1/agents/${agent._id}/publish`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({ changeNote: 'Test' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_PROMPT');
    });

    it('should preserve published version immutability when draft configuration is subsequently edited', async () => {
      const tenant = await setupTenant();
      const agent = await Agent.create({
        organizationId: tenant.org._id,
        name: 'Support Agent',
        draftConfiguration: {
          identity: { greeting: 'Original greeting' },
          instructions: { systemPrompt: 'Original system prompt for customer support.' },
          voice: { voiceId: 'rachel-neutral' },
        },
        createdBy: tenant.owner._id,
        updatedBy: tenant.owner._id,
      });

      // Publish v1
      const pubRes = await request(app)
        .post(`/api/v1/agents/${agent._id}/publish`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({ changeNote: 'v1 release' });

      const version1Id = pubRes.body.data.version._id;

      // Edit working draft
      await request(app)
        .patch(`/api/v1/agents/${agent._id}`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({
          draftConfiguration: {
            identity: { greeting: 'Modified draft greeting' },
            instructions: { systemPrompt: 'Modified draft system prompt.' },
          },
        });

      // Fetch version 1 snapshot -> MUST be unchanged!
      const v1Fetch = await request(app)
        .get(`/api/v1/agents/${agent._id}/versions/${version1Id}`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`);

      expect(v1Fetch.status).toBe(200);
      expect(v1Fetch.body.data.configuration.identity.greeting).toBe('Original greeting');
      expect(v1Fetch.body.data.configuration.instructions.systemPrompt).toBe(
        'Original system prompt for customer support.'
      );
    });

    it('should restore a past published version configuration into the draft canvas', async () => {
      const tenant = await setupTenant();
      const agent = await Agent.create({
        organizationId: tenant.org._id,
        name: 'Support Agent',
        draftConfiguration: {
          identity: { greeting: 'V1 greeting' },
          instructions: { systemPrompt: 'V1 prompt content for testing.' },
          voice: { voiceId: 'rachel-neutral' },
        },
        createdBy: tenant.owner._id,
        updatedBy: tenant.owner._id,
      });

      // Publish v1
      const pub1 = await request(app)
        .post(`/api/v1/agents/${agent._id}/publish`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({ changeNote: 'v1' });

      const v1Id = pub1.body.data.version._id;

      // Edit & Publish v2
      await request(app)
        .patch(`/api/v1/agents/${agent._id}`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({
          draftConfiguration: {
            identity: { greeting: 'V2 greeting' },
            instructions: { systemPrompt: 'V2 prompt content for testing.' },
          },
        });

      await request(app)
        .post(`/api/v1/agents/${agent._id}/publish`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({ changeNote: 'v2' });

      // Restore v1 to draft
      const restoreRes = await request(app)
        .post(`/api/v1/agents/${agent._id}/versions/${v1Id}/restore`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`);

      expect(restoreRes.status).toBe(200);
      expect(restoreRes.body.data.agent.draftConfiguration.identity.greeting).toBe('V1 greeting');
      expect(restoreRes.body.data.agent.draftConfiguration.instructions.systemPrompt).toBe(
        'V1 prompt content for testing.'
      );
    });
  });

  describe('Duplication & Archival Lifecycle', () => {
    it('should duplicate an agent creating a new draft with zero inherited version history', async () => {
      const tenant = await setupTenant();
      const agent = await Agent.create({
        organizationId: tenant.org._id,
        name: 'Appointment Setter',
        draftConfiguration: {
          identity: { greeting: 'Hello, let me book your appointment.' },
          instructions: { systemPrompt: 'You are an appointment scheduling assistant.' },
          voice: { voiceId: 'marcus-deep' },
        },
        createdBy: tenant.owner._id,
        updatedBy: tenant.owner._id,
      });

      // Publish original
      await request(app)
        .post(`/api/v1/agents/${agent._id}/publish`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({ changeNote: 'v1' });

      // Duplicate
      const dupRes = await request(app)
        .post(`/api/v1/agents/${agent._id}/duplicate`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`);

      expect(dupRes.status).toBe(201);
      expect(dupRes.body.data.name).toBe('Appointment Setter (Copy)');
      expect(dupRes.body.data.status).toBe('draft');
      expect(dupRes.body.data.versionCounter).toBe(0);
      expect(dupRes.body.data.activeVersionId).toBeNull();

      // Check version history for duplicate -> MUST be empty
      const versionsRes = await request(app)
        .get(`/api/v1/agents/${dupRes.body.data._id}/versions`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`);

      expect(versionsRes.status).toBe(200);
      expect(versionsRes.body.data.versions.length).toBe(0);
    });

    it('should archive an agent and transition active version to archived', async () => {
      const tenant = await setupTenant();
      const agent = await Agent.create({
        organizationId: tenant.org._id,
        name: 'Bot To Archive',
        draftConfiguration: {
          identity: { greeting: 'Hello!' },
          instructions: { systemPrompt: 'You are a test assistant bot.' },
          voice: { voiceId: 'rachel-neutral' },
        },
        createdBy: tenant.owner._id,
        updatedBy: tenant.owner._id,
      });

      const pubRes = await request(app)
        .post(`/api/v1/agents/${agent._id}/publish`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({ changeNote: 'v1' });

      const versionId = pubRes.body.data.version._id;

      // Archive
      const archiveRes = await request(app)
        .post(`/api/v1/agents/${agent._id}/archive`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`);

      expect(archiveRes.status).toBe(200);

      const agentInDb = await Agent.findById(agent._id);
      expect(agentInDb.status).toBe('archived');

      const versionInDb = await AgentVersion.findById(versionId);
      expect(versionInDb.status).toBe('archived');

      // Restore
      const restoreRes = await request(app)
        .post(`/api/v1/agents/${agent._id}/restore`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`);

      expect(restoreRes.status).toBe(200);
      expect(restoreRes.body.data.status).toBe('published');

      const restoredVersionInDb = await AgentVersion.findById(versionId);
      expect(restoredVersionInDb.status).toBe('active');
    });
  });

  describe('SSRF & Tool Security Validation', () => {
    it('should reject tool definition with localhost or private IP endpointUrl (SSRF guard)', async () => {
      const tenant = await setupTenant();
      const agent = await Agent.create({
        organizationId: tenant.org._id,
        name: 'Tool Bot',
        createdBy: tenant.owner._id,
        updatedBy: tenant.owner._id,
      });

      // Test 127.0.0.1
      const res1 = await request(app)
        .patch(`/api/v1/agents/${agent._id}`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({
          draftConfiguration: {
            tools: [
              {
                toolId: 'tool-1',
                name: 'internal_check',
                description: 'Fetches sensitive local info',
                endpointUrl: 'https://127.0.0.1:8080/secret',
                method: 'POST',
              },
            ],
          },
        });

      expect(res1.status).toBe(400);

      // Test 169.254.169.254 (Cloud metadata)
      const res2 = await request(app)
        .patch(`/api/v1/agents/${agent._id}`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({
          draftConfiguration: {
            tools: [
              {
                toolId: 'tool-2',
                name: 'cloud_metadata',
                description: 'Fetches AWS metadata',
                endpointUrl: 'https://169.254.169.254/latest/meta-data',
                method: 'GET',
              },
            ],
          },
        });

      expect(res2.status).toBe(400);

      // Test valid public HTTPS endpoint -> SUCCESS
      const res3 = await request(app)
        .patch(`/api/v1/agents/${agent._id}`)
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({
          draftConfiguration: {
            tools: [
              {
                toolId: 'tool-3',
                name: 'check_inventory',
                description: 'Checks product stock via public API',
                endpointUrl: 'https://api.example.com/inventory/check',
                method: 'POST',
              },
            ],
          },
        });

      expect(res3.status).toBe(200);
      expect(res3.body.data.draftConfiguration.tools.length).toBe(1);
    });
  });

  describe('Multi-Tenant Isolation & RBAC', () => {
    it('should isolate agents between different organizations', async () => {
      const tenantA = await setupTenant('Tenant A', 'tenant-a');
      const tenantB = await setupTenant('Tenant B', 'tenant-b');

      const agentA = await Agent.create({
        organizationId: tenantA.org._id,
        name: 'Tenant A Agent',
        createdBy: tenantA.owner._id,
        updatedBy: tenantA.owner._id,
      });

      // Tenant B attempts to read Tenant A agent -> 404 NOT_FOUND
      const res1 = await request(app)
        .get(`/api/v1/agents/${agentA._id}`)
        .set('Authorization', `Bearer ${tenantB.ownerToken}`);

      expect(res1.status).toBe(404);

      // Tenant B attempts to update Tenant A agent -> 404 NOT_FOUND
      const res2 = await request(app)
        .patch(`/api/v1/agents/${agentA._id}`)
        .set('Authorization', `Bearer ${tenantB.ownerToken}`)
        .send({ name: 'Hacked Name' });

      expect(res2.status).toBe(404);

      // Tenant B attempts to publish Tenant A agent -> 404 NOT_FOUND
      const res3 = await request(app)
        .post(`/api/v1/agents/${agentA._id}/publish`)
        .set('Authorization', `Bearer ${tenantB.ownerToken}`)
        .send({ changeNote: 'Hacked publish' });

      expect(res3.status).toBe(404);
    });

    it('should enforce RBAC role permissions', async () => {
      const tenant = await setupTenant();

      // Owner, Admin, Manager can create agent
      const resOwner = await request(app)
        .post('/api/v1/agents')
        .set('Authorization', `Bearer ${tenant.ownerToken}`)
        .send({ name: 'Owner Created' });
      expect(resOwner.status).toBe(201);

      const resAdmin = await request(app)
        .post('/api/v1/agents')
        .set('Authorization', `Bearer ${tenant.adminToken}`)
        .send({ name: 'Admin Created' });
      expect(resAdmin.status).toBe(201);

      const resManager = await request(app)
        .post('/api/v1/agents')
        .set('Authorization', `Bearer ${tenant.managerToken}`)
        .send({ name: 'Manager Created' });
      expect(resManager.status).toBe(201);

      // Agent and Viewer CANNOT create agent (403)
      const resAgent = await request(app)
        .post('/api/v1/agents')
        .set('Authorization', `Bearer ${tenant.agentToken}`)
        .send({ name: 'Agent Created' });
      expect(resAgent.status).toBe(403);

      const resViewer = await request(app)
        .post('/api/v1/agents')
        .set('Authorization', `Bearer ${tenant.viewerToken}`)
        .send({ name: 'Viewer Created' });
      expect(resViewer.status).toBe(403);

      // Viewer and Agent CAN list and read agents
      const listRes = await request(app)
        .get('/api/v1/agents')
        .set('Authorization', `Bearer ${tenant.viewerToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.agents.length).toBe(3);
    });
  });
});
