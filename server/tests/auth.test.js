require('./setup');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Organization = require('../src/models/Organization');
const Session = require('../src/models/Session');

describe('Authentication Flow (/api/v1/auth)', () => {
  const validRegisterPayload = {
    name: 'Alice Owner',
    email: 'Alice@Example.COM', // Tests case-insensitivity & normalization
    password: 'Password123!',
    organizationName: 'Acme Technologies',
  };

  describe('POST /api/v1/auth/register', () => {
    it('should successfully register organization and owner, set cookie, and return safe data', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(validRegisterPayload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.user).toBeDefined();
      expect(res.body.data.user.email).toBe('alice@example.com');
      expect(res.body.data.user.role).toBe('owner');
      expect(res.body.data.user.password).toBeUndefined();
      expect(res.body.data.organization).toBeDefined();
      expect(res.body.data.organization.slug).toBe('acme-technologies');

      // Check HTTP-only cookie
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toMatch(/refreshToken=/);
      expect(cookies[0]).toMatch(/HttpOnly/i);

      // Verify Session record in database
      const session = await Session.findOne({ userId: res.body.data.user._id });
      expect(session).not.toBeNull();
      expect(session.revokedAt).toBeNull();
    });

    it('should reject registration with invalid email format', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          ...validRegisterPayload,
          email: 'invalid-email-address',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject registration with weak password (missing number/uppercase)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          ...validRegisterPayload,
          password: 'simplepassword',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should handle duplicate organization names safely by generating a suffixed unique slug', async () => {
      // First registration
      const res1 = await request(app)
        .post('/api/v1/auth/register')
        .send(validRegisterPayload);
      expect(res1.status).toBe(201);
      expect(res1.body.data.organization.slug).toBe('acme-technologies');

      // Second registration with same org name but different user
      const res2 = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Bob Owner',
          email: 'bob@example.com',
          password: 'Password123!',
          organizationName: 'Acme Technologies',
        });

      expect(res2.status).toBe(201);
      expect(res2.body.data.organization.slug).toMatch(/^acme-technologies-[a-f0-9]{6}$/);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/v1/auth/register').send(validRegisterPayload);
    });

    it('should successfully login with valid credentials (case-insensitive email)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'ALICE@EXAMPLE.COM',
          password: 'Password123!',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.user.email).toBe('alice@example.com');
      expect(res.body.data.user.password).toBeUndefined();

      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toMatch(/refreshToken=/);
    });

    it('should reject login with wrong password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'alice@example.com',
          password: 'WrongPassword123!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should reject login for non-existent email', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'Password123!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should reject login for suspended user (403)', async () => {
      await User.updateOne({ email: 'alice@example.com' }, { status: 'suspended' });

      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'alice@example.com',
          password: 'Password123!',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('USER_SUSPENDED');
    });

    it('should reject login for suspended organization (403)', async () => {
      await Organization.updateOne({ slug: 'acme-technologies' }, { status: 'suspended' });

      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'alice@example.com',
          password: 'Password123!',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ORGANIZATION_SUSPENDED');
    });
  });

  describe('GET /api/v1/auth/me', () => {
    let accessToken;

    beforeEach(async () => {
      const reg = await request(app).post('/api/v1/auth/register').send(validRegisterPayload);
      accessToken = reg.body.data.accessToken;
    });

    it('should return user profile when authenticated with valid Bearer token', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('alice@example.com');
      expect(res.body.data.organization.name).toBe('Acme Technologies');
    });

    it('should return 401 UNAUTHENTICATED without Bearer token', async () => {
      const res = await request(app).get('/api/v1/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });
  });

  describe('POST /api/v1/auth/refresh & Replay Detection', () => {
    let initialRefreshToken;
    let initialAccessToken;

    beforeEach(async () => {
      const reg = await request(app).post('/api/v1/auth/register').send(validRegisterPayload);
      initialAccessToken = reg.body.data.accessToken;

      const cookies = reg.headers['set-cookie'];
      const match = cookies[0].match(/refreshToken=([^;]+)/);
      initialRefreshToken = match ? match[1] : null;
    });

    it('should rotate refresh token and return new access token', async () => {
      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', [`refreshToken=${initialRefreshToken}`]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.accessToken).not.toBe(initialAccessToken);

      // Verify old session was marked revoked
      const oldSession = await Session.findOne({ refreshTokenHash: { $exists: true }, revokedAt: { $ne: null } });
      expect(oldSession).not.toBeNull();

      // Verify new session is active
      const newCookies = res.headers['set-cookie'];
      expect(newCookies).toBeDefined();
      const newMatch = newCookies[0].match(/refreshToken=([^;]+)/);
      const newRefreshToken = newMatch ? newMatch[1] : null;
      expect(newRefreshToken).not.toBe(initialRefreshToken);
    });

    it('should detect token replay and revoke all active sessions for that user', async () => {
      // 1. First valid refresh
      const firstRefresh = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', [`refreshToken=${initialRefreshToken}`]);
      expect(firstRefresh.status).toBe(200);

      // 2. Replay the OLD rotated token (attacker reusing leaked token)
      const replayAttempt = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', [`refreshToken=${initialRefreshToken}`]);

      expect(replayAttempt.status).toBe(401);
      expect(replayAttempt.body.error.code).toBe('INVALID_REFRESH_TOKEN');

      // 3. Verify ALL sessions for the user have been revoked
      const activeSessions = await Session.find({ revokedAt: null });
      expect(activeSessions.length).toBe(0);
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('should revoke session and clear cookie even if access token is not provided', async () => {
      const reg = await request(app).post('/api/v1/auth/register').send(validRegisterPayload);
      const cookies = reg.headers['set-cookie'];
      const match = cookies[0].match(/refreshToken=([^;]+)/);
      const refreshToken = match ? match[1] : null;

      const res = await request(app)
        .post('/api/v1/auth/logout')
        .set('Cookie', [`refreshToken=${refreshToken}`]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify session marked revoked in DB
      const session = await Session.findOne({ revokedAt: { $ne: null } });
      expect(session).not.toBeNull();
    });
  });
});
