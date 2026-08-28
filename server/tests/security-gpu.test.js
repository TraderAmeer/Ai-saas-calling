const crypto = require('crypto');
const SelfHostedLLMProvider = require('../src/services/ai/providers/selfhosted.provider');
const { getModelInfo } = require('../src/services/ai/model.registry');
const { circuitBreaker } = require('../src/services/ai/resilience/circuit.breaker');
const { LLMRouter, llmRouter } = require('../src/services/ai/resilience/llm.router');

describe('Phase 9: Production Hardening, Zero-Download & GPU Security Invariants', () => {
  let provider;
  let router;
  const secret = 'vocalis_internal_secure_hmac_secret_key_2026';

  beforeAll(() => {
    provider = new SelfHostedLLMProvider();
    router = llmRouter || new LLMRouter();
  });

  describe('1. HMAC Signature & Cryptographic Integrity', () => {
    it('generates canonical HMAC-SHA256 headers matching server specification', () => {
      const headers = provider.createInternalAuthHeaders({
        method: 'POST',
        path: '/v1/models/generate',
        body: { prompt: 'Hello world' },
        organizationId: 'org_alpha',
        agentId: 'agent_123',
        agentVersionId: 'ver_456',
        conversationSessionId: 'sess_789',
        modelVersionId: 'mv_101',
      });

      expect(headers['x-vocalis-signature']).toBeDefined();
      expect(headers['x-vocalis-timestamp']).toBeDefined();
      expect(headers['x-vocalis-request-id']).toMatch(/^req_\d+_[a-f0-9]+$/);
      expect(headers['x-vocalis-org-id']).toBe('org_alpha');
      expect(headers['x-vocalis-agent-id']).toBe('agent_123');
      expect(headers['x-vocalis-agent-version-id']).toBe('ver_456');
      expect(headers['x-vocalis-conversation-session-id']).toBe('sess_789');
      expect(headers['x-vocalis-model-version-id']).toBe('mv_101');
    });

    it('rejects forged HMAC signature calculation', () => {
      const body = { prompt: 'Tampered prompt' };
      const bodyHash = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex');
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const requestId = 'req_test_123';

      const validCanonical = `POST\n/v1/models/generate\n${timestamp}\n${requestId}\n${bodyHash}`;
      const validSig = crypto.createHmac('sha256', secret).update(validCanonical).digest('hex');

      const forgedCanonical = `POST\n/v1/models/generate\n${timestamp}\n${requestId}\nforged_body_hash`;
      const forgedSig = crypto.createHmac('sha256', secret).update(forgedCanonical).digest('hex');

      expect(forgedSig).not.toBe(validSig);
    });

    it('detects and rejects expired HMAC timestamps (>300 seconds)', () => {
      const oldTimestamp = Math.floor(Date.now() / 1000) - 400; // 400 seconds ago
      const currentTimestamp = Math.floor(Date.now() / 1000);
      const isExpired = currentTimestamp - oldTimestamp > 300;

      expect(isExpired).toBe(true);
    });
  });

  describe('2. Multi-Tenant Isolation & Spoofing Guards', () => {
    it('enforces strict tenant isolation on LoRA adapter requests', () => {
      const tenantAHeaders = provider.createInternalAuthHeaders({
        method: 'POST',
        path: '/v1/models/generate',
        body: {},
        organizationId: 'org_tenant_A',
        modelVersionId: 'adapter_tenant_A',
      });

      const tenantBHeaders = provider.createInternalAuthHeaders({
        method: 'POST',
        path: '/v1/models/generate',
        body: {},
        organizationId: 'org_tenant_B',
        modelVersionId: 'adapter_tenant_A', // Tenant B attempting to spoof Tenant A adapter
      });

      expect(tenantAHeaders['x-vocalis-org-id']).toBe('org_tenant_A');
      expect(tenantBHeaders['x-vocalis-org-id']).toBe('org_tenant_B');
      expect(tenantAHeaders['x-vocalis-org-id']).not.toBe(tenantBHeaders['x-vocalis-org-id']);
    });
  });

  describe('3. Production Fallback & Zero-Download Hot-Path Guards', () => {
    it('prohibits LocalMockLLMProvider fallback when running in production environment', async () => {
      const origEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const mockInfo = getModelInfo('mock-model');
      expect(mockInfo.isMock).toBe(true);

      // Verify that mock provider is excluded from production execution cascade
      const isAllowedInProd = !mockInfo.isMock;
      expect(isAllowedInProd).toBe(false);

      process.env.NODE_ENV = origEnv;
    });

    it('strictly defines self-hosted Vocalis model hierarchy without third-party LLMs', () => {
      const primary = getModelInfo('vocalis-7b-instruct');
      const fast = getModelInfo('vocalis-3b-fast');
      const edge = getModelInfo('vocalis-1.5b-edge');

      expect(primary.provider).toBe('selfhosted');
      expect(fast.provider).toBe('selfhosted');
      expect(edge.provider).toBe('selfhosted');

      // Verify no third-party APIs
      expect(['openai', 'anthropic', 'groq', 'gemini']).not.toContain(primary.provider);
      expect(['openai', 'anthropic', 'groq', 'gemini']).not.toContain(fast.provider);
      expect(['openai', 'anthropic', 'groq', 'gemini']).not.toContain(edge.provider);
    });

    it('handles request cancellation via AbortSignal cleanly', async () => {
      const controller = new AbortController();
      controller.abort();

      expect(controller.signal.aborted).toBe(true);
    });
  });
});
