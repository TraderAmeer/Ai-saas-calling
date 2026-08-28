require('./setup');
const request = require('supertest');
const app = require('../src/app');
const BenchmarkReport = require('../src/models/BenchmarkReport');

describe('Phase 8: GPU Inference & Capacity Benchmark API (/api/v1/benchmarks)', () => {
  let tenantOwner;
  let viewerToken;

  beforeEach(async () => {
    const email = `benchmark.owner.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@vocalis-test.com`;
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        organizationName: 'Benchmark AI Corp',
        name: 'Benchmark Admin',
        email,
        password: 'Password123!',
      });

    tenantOwner = {
      token: regRes.body.data.accessToken,
      orgId: regRes.body.data.organization._id,
      user: regRes.body.data.user,
    };

    // Create Viewer
    const viewerEmail = `viewer.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@vocalis-test.com`;
    await request(app)
      .post('/api/v1/organizations/me/users')
      .set('Authorization', `Bearer ${tenantOwner.token}`)
      .send({
        name: 'Viewer Member',
        email: viewerEmail,
        password: 'Password123!',
        role: 'viewer',
      });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: viewerEmail,
        password: 'Password123!',
      });

    viewerToken = loginRes.body.data.accessToken;
  });

  describe('RBAC & Benchmark Operations', () => {
    it('should reject unauthorized viewer from triggering a benchmark run (403)', async () => {
      const res = await request(app)
        .post('/api/v1/benchmarks/run')
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({
          modelAlias: 'vocalis-7b-instruct',
          concurrencyLevels: [1, 5],
        });

      expect(res.status).toBe(403);
    });

    it('should allow admin/owner to trigger benchmark and store certified capacity in database', async () => {
      const res = await request(app)
        .post('/api/v1/benchmarks/run')
        .set('Authorization', `Bearer ${tenantOwner.token}`)
        .send({
          modelAlias: 'vocalis-3b-fast',
          concurrencyLevels: [1, 2],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.report.benchmarkId).toBeDefined();
      expect(res.body.data.report.modelAlias).toBe('vocalis-3b-fast');
      expect(res.body.data.report.concurrencyResults.length).toBe(2);

      // Verify persisted in DB
      const dbReport = await BenchmarkReport.findOne({ benchmarkId: res.body.data.report.benchmarkId });
      expect(dbReport).toBeDefined();
      expect(dbReport.certifiedCapacityCalls).toBeGreaterThanOrEqual(0);
    });

    it('should fetch certified capacity summary for a tier', async () => {
      // Seed a report
      await BenchmarkReport.create({
        organizationId: tenantOwner.orgId,
        benchmarkId: `bench_test_${Date.now()}`,
        modelAlias: 'vocalis-7b-instruct',
        quantization: 'awq-4bit',
        concurrencyResults: [
          {
            concurrency: 1,
            ttft: { p50_ms: 120, p90_ms: 140, p95_ms: 150, p99_ms: 160, mean_ms: 130, max_ms: 170 },
            tokens_per_sec_per_stream: 45,
            aggregate_tokens_per_sec: 45,
            queue_latency_p95_ms: 5,
            vram_peak_gb: 5.5,
            kv_cache_peak_percent: 20,
            adapter_switch_ms: 1.2,
            total_requests: 1,
            successful_requests: 1,
            meets_voice_slo: true,
          },
        ],
        certifiedCapacityCalls: 1,
        sloComplianceStatus: 'DEGRADED',
        summaryMarkdown: '# Test Summary',
        executedBy: tenantOwner.user._id,
      });

      const res = await request(app)
        .get('/api/v1/benchmarks/capacity?modelAlias=vocalis-7b-instruct')
        .set('Authorization', `Bearer ${tenantOwner.token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.capacity.certifiedCapacityCalls).toBe(1);
      expect(res.body.data.capacity.modelAlias).toBe('vocalis-7b-instruct');
    });
  });
});
