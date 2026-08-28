require('./setup');
const request = require('supertest');
const app = require('../src/app');

describe('Multi-Tenant Isolation & Cross-Tenant Data Guards', () => {
  let orgAId;
  let ownerAToken;
  let userA1Id;

  let orgBId;
  let ownerBToken;
  let userB1Id;

  beforeEach(async () => {
    // 1. Register Organization A
    const regA = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice Org A',
      email: 'owner@orga.com',
      password: 'Password123!',
      organizationName: 'Tenant Organization Alpha',
    });
    orgAId = regA.body.data.organization._id;
    ownerAToken = regA.body.data.accessToken;

    // Create user in Org A
    const userARes = await request(app)
      .post('/api/v1/organizations/me/users')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        name: 'Agent A1',
        email: 'agent1@orga.com',
        password: 'Password123!',
        role: 'agent',
      });
    userA1Id = userARes.body.data._id;

    // 2. Register Organization B
    const regB = await request(app).post('/api/v1/auth/register').send({
      name: 'Bob Org B',
      email: 'owner@orgb.com',
      password: 'Password123!',
      organizationName: 'Tenant Organization Beta',
    });
    orgBId = regB.body.data.organization._id;
    ownerBToken = regB.body.data.accessToken;

    // Create user in Org B
    const userBRes = await request(app)
      .post('/api/v1/organizations/me/users')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({
        name: 'Agent B1',
        email: 'agent1@orgb.com',
        password: 'Password123!',
        role: 'agent',
      });
    userB1Id = userBRes.body.data._id;
  });

  describe('Organization Isolation', () => {
    it('Tenant A member always gets Tenant A organization profile', async () => {
      const res = await request(app)
        .get('/api/v1/organizations/me')
        .set('Authorization', `Bearer ${ownerAToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data._id).toBe(orgAId);
      expect(res.body.data.name).toBe('Tenant Organization Alpha');
      expect(res.body.data._id).not.toBe(orgBId);
    });

    it('Tenant B member always gets Tenant B organization profile', async () => {
      const res = await request(app)
        .get('/api/v1/organizations/me')
        .set('Authorization', `Bearer ${ownerBToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data._id).toBe(orgBId);
      expect(res.body.data.name).toBe('Tenant Organization Beta');
    });
  });

  describe('User Listing & Isolation', () => {
    it('Tenant A user list contains ONLY Tenant A users, never Tenant B users', async () => {
      const res = await request(app)
        .get('/api/v1/organizations/me/users')
        .set('Authorization', `Bearer ${ownerAToken}`);

      expect(res.status).toBe(200);
      const userIds = res.body.data.users.map((u) => u._id);
      expect(userIds).toContain(userA1Id);
      expect(userIds).not.toContain(userB1Id);
      expect(res.body.data.users.every((u) => u.organizationId === orgAId)).toBe(true);
    });
  });

  describe('Cross-Tenant Direct Resource Access Protection', () => {
    it('Tenant A cannot fetch Tenant B user by ID (returns 404 to avoid leaking existence)', async () => {
      const res = await request(app)
        .get(`/api/v1/organizations/me/users/${userB1Id}`)
        .set('Authorization', `Bearer ${ownerAToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('Tenant A cannot update Tenant B user by ID (returns 404)', async () => {
      const res = await request(app)
        .patch(`/api/v1/organizations/me/users/${userB1Id}`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({ name: 'Malicious Change' });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('Tenant A injecting organizationId in request body cannot mutate other tenants', async () => {
      const res = await request(app)
        .patch('/api/v1/organizations/me')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({
          name: 'Alpha Renamed',
          organizationId: orgBId, // Injected malicious payload
        });

      expect(res.status).toBe(200);
      expect(res.body.data._id).toBe(orgAId);

      // Verify Org B remains unmodified
      const orgBCheck = await request(app)
        .get('/api/v1/organizations/me')
        .set('Authorization', `Bearer ${ownerBToken}`);

      expect(orgBCheck.body.data.name).toBe('Tenant Organization Beta');
    });
  });
});
