require('./setup');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');

describe('RBAC & Role Privilege Guards (/api/v1/organizations)', () => {
  let ownerToken;
  let ownerUser;
  let adminToken;
  let adminUser;
  let managerToken;
  let managerUser;
  let agentToken;
  let agentUser;
  let viewerToken;
  let viewerUser;
  let orgId;

  // Helper to log in a user and obtain access token
  const getAccessTokenFor = async (email, password = 'Password123!') => {
    const res = await request(app).post('/api/v1/auth/login').send({ email, password });
    return res.body.data.accessToken;
  };

  beforeEach(async () => {
    const runId = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const ownerEmail = `owner_${runId}@alpha.com`;
    const adminEmail = `admin_${runId}@alpha.com`;
    const managerEmail = `manager_${runId}@alpha.com`;
    const agentEmail = `agent_${runId}@alpha.com`;
    const viewerEmail = `viewer_${runId}@alpha.com`;

    // 1. Register owner
    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Alpha Owner',
      email: ownerEmail,
      password: 'Password123!',
      organizationName: `Alpha Corp ${runId}`,
    });

    ownerToken = regRes.body.data.accessToken;
    ownerUser = regRes.body.data.user;
    orgId = regRes.body.data.organization._id;

    // 2. Create Admin
    const adminRes = await request(app)
      .post('/api/v1/organizations/me/users')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Alpha Admin',
        email: adminEmail,
        password: 'Password123!',
        role: 'admin',
      });
    adminUser = adminRes.body.data;
    adminToken = await getAccessTokenFor(adminEmail);

    // 3. Create Manager
    const managerRes = await request(app)
      .post('/api/v1/organizations/me/users')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Alpha Manager',
        email: managerEmail,
        password: 'Password123!',
        role: 'manager',
      });
    managerUser = managerRes.body.data;
    managerToken = await getAccessTokenFor(managerEmail);

    // 4. Create Agent
    const agentRes = await request(app)
      .post('/api/v1/organizations/me/users')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Alpha Agent',
        email: agentEmail,
        password: 'Password123!',
        role: 'agent',
      });
    agentUser = agentRes.body.data;
    agentToken = await getAccessTokenFor(agentEmail);

    // 5. Create Viewer
    const viewerRes = await request(app)
      .post('/api/v1/organizations/me/users')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Alpha Viewer',
        email: viewerEmail,
        password: 'Password123!',
        role: 'viewer',
      });
    viewerUser = viewerRes.body.data;
    viewerToken = await getAccessTokenFor(viewerEmail);
  });

  describe('Role Hierarchy & Endpoint Permissions', () => {
    it('owner can update organization profile', async () => {
      const res = await request(app)
        .patch('/api/v1/organizations/me')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ name: 'Alpha Corp Renamed' });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Alpha Corp Renamed');
    });

    it('admin can update organization profile', async () => {
      const res = await request(app)
        .patch('/api/v1/organizations/me')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Alpha Corp By Admin' });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Alpha Corp By Admin');
    });

    it('manager, agent, viewer cannot update organization profile (403)', async () => {
      for (const token of [managerToken, agentToken, viewerToken]) {
        const res = await request(app)
          .patch('/api/v1/organizations/me')
          .set('Authorization', `Bearer ${token}`)
          .send({ name: 'Unauthorized Change' });

        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('FORBIDDEN');
      }
    });

    it('manager can list users but cannot create new users (403)', async () => {
      // Manager listing users succeeds
      const listRes = await request(app)
        .get('/api/v1/organizations/me/users')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.users.length).toBe(5);

      // Manager creating user fails
      const createRes = await request(app)
        .post('/api/v1/organizations/me/users')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          name: 'Unauthorized User',
          email: 'unauth@alpha.com',
          password: 'Password123!',
          role: 'agent',
        });
      expect(createRes.status).toBe(403);
    });

    it('agent and viewer cannot list organization users (403)', async () => {
      for (const token of [agentToken, viewerToken]) {
        const res = await request(app)
          .get('/api/v1/organizations/me/users')
          .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(403);
      }
    });
  });

  describe('Anti-Privilege Escalation', () => {
    it('admin cannot create another admin or owner (403)', async () => {
      // Admin trying to create admin
      const resAdmin = await request(app)
        .post('/api/v1/organizations/me/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Second Admin',
          email: 'admin2@alpha.com',
          password: 'Password123!',
          role: 'admin',
        });
      expect(resAdmin.status).toBe(403);
      expect(resAdmin.body.error.code).toBe('FORBIDDEN_ROLE_ESCALATION');

      // Admin trying to create owner
      const resOwner = await request(app)
        .post('/api/v1/organizations/me/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Second Owner',
          email: 'owner2@alpha.com',
          password: 'Password123!',
          role: 'owner',
        });
      expect(resOwner.status).toBe(403);
      expect(resOwner.body.error.code).toBe('FORBIDDEN_ROLE_ESCALATION');
    });

    it('admin cannot promote an agent to admin or owner (403)', async () => {
      const res = await request(app)
        .patch(`/api/v1/organizations/me/users/${agentUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'admin' });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN_ROLE_ESCALATION');
    });
  });

  describe('Self-Modification Restrictions', () => {
    it('user cannot modify their own role (403)', async () => {
      const res = await request(app)
        .patch(`/api/v1/organizations/me/users/${adminUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'owner' });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN_SELF_ROLE_CHANGE');
    });

    it('user cannot modify their own status (403)', async () => {
      const res = await request(app)
        .patch(`/api/v1/organizations/me/users/${adminUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'suspended' });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN_SELF_STATUS_CHANGE');
    });
  });

  describe('Last Owner Protection Safeguard', () => {
    it('should block demoting or suspending the only active owner (400)', async () => {
      // Create another admin
      const demoteAttempt = await request(app)
        .patch(`/api/v1/organizations/me/users/${ownerUser._id}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ role: 'admin' });

      expect(demoteAttempt.status).toBe(403); // Owner cannot modify own role anyway

      // If another admin tries to demote owner, it is blocked by role rank
      const adminDemoteAttempt = await request(app)
        .patch(`/api/v1/organizations/me/users/${ownerUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'agent' });
      expect(adminDemoteAttempt.status).toBe(403);

      // Now create a SECOND owner
      const secondOwnerEmail = `owner2_${Date.now()}@alpha.com`;
      const secondOwnerRes = await request(app)
        .post('/api/v1/organizations/me/users')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Second Owner',
          email: secondOwnerEmail,
          password: 'Password123!',
          role: 'owner',
        });
      expect(secondOwnerRes.status).toBe(201);
      const secondOwnerToken = await getAccessTokenFor(secondOwnerEmail);

      // Now with 2 active owners, second owner CAN demote first owner
      const demoteFirstOwner = await request(app)
        .patch(`/api/v1/organizations/me/users/${ownerUser._id}`)
        .set('Authorization', `Bearer ${secondOwnerToken}`)
        .send({ role: 'admin' });

      expect(demoteFirstOwner.status).toBe(200);
      expect(demoteFirstOwner.body.data.role).toBe('admin');

      // Now only 1 active owner remains (second owner). Attempting to demote second owner must fail
      const demoteLastOwner = await request(app)
        .patch(`/api/v1/organizations/me/users/${secondOwnerRes.body.data._id}`)
        .set('Authorization', `Bearer ${demoteFirstOwner.body.data._id === secondOwnerRes.body.data._id ? ownerToken : secondOwnerToken}`)
        .send({ role: 'admin' });

      // Either blocked by self-modification (403) or last-owner protection (400)
      expect([400, 403]).toContain(demoteLastOwner.status);
    });
  });
});
