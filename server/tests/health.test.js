require('./setup');
const request = require('supertest');
const app = require('../src/app');

describe('Health Endpoints (/health)', () => {
  describe('GET /health/live', () => {
    it('should return 200 and healthy status for process liveness', async () => {
      const res = await request(app).get('/health/live');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('healthy');
      expect(typeof res.body.data.uptime).toBe('number');
      expect(res.body.data.timestamp).toBeDefined();
    });
  });

  describe('GET /health/ready', () => {
    it('should return 200 and database connected for readiness probe', async () => {
      const res = await request(app).get('/health/ready');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('ready');
      expect(res.body.data.database).toBe('connected');
    });
  });

  describe('GET /health', () => {
    it('should return 200 and aggregate health status', async () => {
      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('healthy');
      expect(res.body.data.database).toBe('connected');
    });
  });
});
