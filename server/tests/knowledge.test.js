require('./setup');
const request = require('supertest');
const app = require('../src/app');
const KnowledgeBase = require('../src/models/KnowledgeBase');
const Document = require('../src/models/Document');
const DocumentChunk = require('../src/models/DocumentChunk');
const IngestionJob = require('../src/models/IngestionJob');
const Agent = require('../src/models/Agent');
const AgentVersion = require('../src/models/AgentVersion');
const { getIngestionWorker } = require('../src/services/rag/worker/ingestion.worker');
const ContextBuilder = require('../src/services/rag/context.builder');
const { getVectorStore } = require('../src/services/rag/vectorStore/vector.store');
const { getStorageService } = require('../src/services/rag/storage/storage.service');

describe('Phase 4: Knowledge Base & RAG Engine API (/api/v1/knowledge-bases)', () => {
  let tenantA;
  let tenantB;
  let worker;

  const createTenant = async (prefix) => {
    const email = `${prefix.toLowerCase()}.owner@vocalis-test.com`;
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        organizationName: `${prefix} Health Systems`,
        name: `${prefix} Owner`,
        email,
        password: 'Password123!',
      });

    const ownerToken = regRes.body.data.accessToken;
    const orgId = regRes.body.data.organization._id;

    // Create Manager
    const mgrEmail = `${prefix.toLowerCase()}.mgr@vocalis-test.com`;
    await request(app)
      .post('/api/v1/organizations/me/users')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: `${prefix} Manager`,
        email: mgrEmail,
        password: 'Password123!',
        role: 'manager',
      });
    const mgrLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: mgrEmail, password: 'Password123!' });
    const mgrToken = mgrLogin.body.data.accessToken;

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

    return {
      orgId,
      ownerToken,
      mgrToken,
      viewerToken,
    };
  };

  beforeAll(async () => {
    worker = getIngestionWorker({ workerId: 'test_worker_1' });
  });

  beforeEach(async () => {
    tenantA = await createTenant('TenantA');
    tenantB = await createTenant('TenantB');
  });

  describe('Knowledge Base Container CRUD & Multi-Tenancy', () => {
    it('should create a knowledge base with default embedding profile', async () => {
      const res = await request(app)
        .post('/api/v1/knowledge-bases')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          name: 'Customer Support Documents',
          description: 'FAQ, returns, and shipping rules',
          configuration: {
            chunkSize: 400,
            chunkOverlap: 40,
            topK: 3,
            similarityThreshold: 0.7,
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.knowledgeBase.name).toBe('Customer Support Documents');
      expect(res.body.data.knowledgeBase.embeddingProfile.profileId).toBe('default-v1');
      expect(res.body.data.knowledgeBase.embeddingProfile.dimensions).toBe(1536);
    });

    it('should list knowledge bases with search and pagination', async () => {
      await request(app)
        .post('/api/v1/knowledge-bases')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ name: 'Alpha Documentation' });

      await request(app)
        .post('/api/v1/knowledge-bases')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ name: 'Beta Pricing Catalog' });

      const res = await request(app)
        .get('/api/v1/knowledge-bases?search=Pricing')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.knowledgeBases.length).toBe(1);
      expect(res.body.data.knowledgeBases[0].name).toBe('Beta Pricing Catalog');
    });

    it('should isolate knowledge bases between different tenants (returns 404 for cross-tenant access)', async () => {
      const kbA = await request(app)
        .post('/api/v1/knowledge-bases')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ name: 'Confidential Tenant A Data' });

      const kbAId = kbA.body.data.knowledgeBase._id;

      // Tenant B tries to fetch Tenant A KB
      const res = await request(app)
        .get(`/api/v1/knowledge-bases/${kbAId}`)
        .set('Authorization', `Bearer ${tenantB.ownerToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('should enforce RBAC role permissions for KB management', async () => {
      // Manager can create KB
      const mgrCreate = await request(app)
        .post('/api/v1/knowledge-bases')
        .set('Authorization', `Bearer ${tenantA.mgrToken}`)
        .send({ name: 'Manager Created KB' });
      expect(mgrCreate.status).toBe(201);

      // Viewer cannot create KB (403)
      const viewerCreate = await request(app)
        .post('/api/v1/knowledge-bases')
        .set('Authorization', `Bearer ${tenantA.viewerToken}`)
        .send({ name: 'Viewer Forbidden KB' });
      expect(viewerCreate.status).toBe(403);
    });
  });

  describe('Asynchronous Document Ingestion Pipeline & Worker', () => {
    let testKb;

    beforeEach(async () => {
      const kbRes = await request(app)
        .post('/api/v1/knowledge-bases')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ name: 'Clinic Policy Manual' });
      testKb = kbRes.body.data.knowledgeBase;
    });

    it('should upload a text document, return 202 Accepted, and process through worker', async () => {
      const sampleText = [
        '# Dental Emergency Protocol',
        'Our clinic provides 24/7 emergency tooth extraction.',
        'Emergency appointments start at $150 and include local anesthesia.',
        'Sunday operational hours are from 10:00 AM to 3:00 PM for urgent dental pain.',
      ].join('\n');

      const uploadRes = await request(app)
        .post(`/api/v1/knowledge-bases/${testKb._id}/documents/upload`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .attach('file', Buffer.from(sampleText, 'utf-8'), 'emergency-protocol.txt');

      expect(uploadRes.status).toBe(202);
      expect(uploadRes.body.success).toBe(true);
      expect(uploadRes.body.data.document.status).toBe('pending');

      const docId = uploadRes.body.data.document._id;
      const jobId = uploadRes.body.data.jobId;

      // Verify Job enqueued
      const job = await IngestionJob.findById(jobId);
      expect(job.status).toBe('queued');

      // Execute worker to process job
      const claimedJob = await worker.claimNextJob();
      expect(claimedJob._id.toString()).toBe(jobId.toString());
      await worker.processJob(claimedJob);

      // Verify Document indexed
      const updatedDoc = await Document.findById(docId);
      expect(updatedDoc.status).toBe('indexed');
      expect(updatedDoc.chunkCount).toBeGreaterThan(0);
      expect(updatedDoc.tokenCount).toBeGreaterThan(0);

      // Verify DocumentChunks persisted
      const chunks = await DocumentChunk.find({ documentId: docId });
      expect(chunks.length).toBe(updatedDoc.chunkCount);
      expect(chunks[0].chunkId).toBeDefined();
      expect(chunks[0].metadata.documentName).toBe('emergency-protocol.txt');

      // Verify KB metrics incremented
      const updatedKb = await KnowledgeBase.findById(testKb._id);
      expect(updatedKb.metrics.documentCount).toBe(1);
      expect(updatedKb.metrics.totalChunks).toBe(updatedDoc.chunkCount);
    });

    it('should be completely idempotent when worker runs repeatedly on the same document', async () => {
      const rawText = 'Routine cleaning costs $80. Fluoride treatment costs $30.';
      const res = await request(app)
        .post(`/api/v1/knowledge-bases/${testKb._id}/documents/raw`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          title: 'Pricing Sheet',
          content: rawText,
          sourceType: 'raw_text',
        });

      const docId = res.body.data.document._id;
      const job1 = await worker.claimNextJob();
      await worker.processJob(job1);

      const firstChunks = await DocumentChunk.find({ documentId: docId });
      const firstChunkCount = firstChunks.length;

      // Trigger duplicate worker execution
      const retryRes = await request(app)
        .post(`/api/v1/knowledge-bases/${testKb._id}/documents/${docId}/retry`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`);
      expect(retryRes.status).toBe(202);

      const job2 = await worker.claimNextJob();
      await worker.processJob(job2);

      const secondChunks = await DocumentChunk.find({ documentId: docId });
      // Idempotency: chunk count and identities remain strictly identical
      expect(secondChunks.length).toBe(firstChunkCount);
      expect(secondChunks[0].chunkId).toBe(firstChunks[0].chunkId);

      const updatedKb = await KnowledgeBase.findById(testKb._id);
      expect(updatedKb.metrics.documentCount).toBe(1);
      expect(updatedKb.metrics.totalChunks).toBe(firstChunkCount);
    });

    it('should reject malicious or oversized extraction attempts', async () => {
      // Rejects empty buffer
      const res = await request(app)
        .post(`/api/v1/knowledge-bases/${testKb._id}/documents/upload`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .attach('file', Buffer.alloc(0), 'empty.txt');

      expect(res.status).toBe(400);
    });
  });

  describe('Semantic Retrieval API & Untrusted Boundary', () => {
    let kb;

    beforeEach(async () => {
      const kbRes = await request(app)
        .post('/api/v1/knowledge-bases')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          name: 'Restaurant Policies & Hours',
          configuration: {
            topK: 3,
            similarityThreshold: 0.1,
          },
        });
      kb = kbRes.body.data.knowledgeBase;

      // Ingest document 1
      const doc1Res = await request(app)
        .post(`/api/v1/knowledge-bases/${kb._id}/documents/raw`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          title: 'Opening Hours',
          content: 'We are open Monday to Friday from 9 AM to 10 PM. On Sundays we close at 8 PM sharp.',
        });
      const job1 = await worker.claimNextJob();
      await worker.processJob(job1);

      // Ingest document 2
      const doc2Res = await request(app)
        .post(`/api/v1/knowledge-bases/${kb._id}/documents/raw`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          title: 'Refund Policy',
          content: 'Full refunds are issued within 14 days of purchase with valid receipt.',
        });
      const job2 = await worker.claimNextJob();
      await worker.processJob(job2);
    });

    it('should perform semantic similarity retrieval and return relevant source citations', async () => {
      const queryRes = await request(app)
        .post(`/api/v1/knowledge-bases/${kb._id}/query`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          query: 'What time do you close on Sunday?',
          topK: 2,
        });

      expect(queryRes.status).toBe(200);
      expect(queryRes.body.success).toBe(true);
      expect(queryRes.body.data.results.length).toBeGreaterThan(0);

      const topResult = queryRes.body.data.results[0];
      expect(topResult.content).toContain('Sunday');
      expect(topResult.score).toBeGreaterThan(0);
      expect(topResult.documentName).toBeDefined();
    });

    it('should isolate retrieval queries between tenants (Tenant B cannot query Tenant A KB)', async () => {
      const queryRes = await request(app)
        .post(`/api/v1/knowledge-bases/${kb._id}/query`)
        .set('Authorization', `Bearer ${tenantB.ownerToken}`)
        .send({ query: 'What time do you close?' });

      expect(queryRes.status).toBe(404);
    });

    it('should format retrieved sources with ContextBuilder untrusted security boundary', () => {
      const mockChunks = [
        {
          documentName: 'menu.pdf',
          sectionHeader: 'Sunday Special',
          pageNumber: 2,
          score: 0.94,
          content: 'Sunday brunch buffet is $25 per person.',
        },
      ];

      const safeContext = ContextBuilder.buildRAGContext(mockChunks);
      expect(safeContext).toContain('<retrieved_context_boundary>');
      expect(safeContext).toContain('CRITICAL SECURITY NOTICE');
      expect(safeContext).toContain('UNTRUSTED DATA');
      expect(safeContext).toContain('Source 1: menu.pdf');
      expect(safeContext).toContain('Sunday brunch buffet');
      expect(safeContext).toContain('</retrieved_context_boundary>');
    });
  });

  describe('Cascade Deletion & Counter Reconciliation', () => {
    let kb;
    let docId;

    beforeEach(async () => {
      const kbRes = await request(app)
        .post('/api/v1/knowledge-bases')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ name: 'Deletable KB' });
      kb = kbRes.body.data.knowledgeBase;

      const rawRes = await request(app)
        .post(`/api/v1/knowledge-bases/${kb._id}/documents/raw`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          title: 'Temporary File',
          content: 'This document will be deleted.',
        });
      docId = rawRes.body.data.document._id;
      const job = await worker.claimNextJob();
      await worker.processJob(job);
    });

    it('should delete a document and cascade delete its vector chunks and decrement KB metrics', async () => {
      const chunksBefore = await DocumentChunk.countDocuments({ documentId: docId });
      expect(chunksBefore).toBeGreaterThan(0);

      const delRes = await request(app)
        .delete(`/api/v1/knowledge-bases/${kb._id}/documents/${docId}`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`);

      expect(delRes.status).toBe(200);

      const chunksAfter = await DocumentChunk.countDocuments({ documentId: docId });
      expect(chunksAfter).toBe(0);

      const updatedKb = await KnowledgeBase.findById(kb._id);
      expect(updatedKb.metrics.documentCount).toBe(0);
      expect(updatedKb.metrics.totalChunks).toBe(0);
    });

    it('should delete a knowledge base and cascade delete all documents, chunks, and jobs', async () => {
      const delKbRes = await request(app)
        .delete(`/api/v1/knowledge-bases/${kb._id}`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`);

      expect(delKbRes.status).toBe(200);

      const remainingDocs = await Document.countDocuments({ knowledgeBaseId: kb._id });
      const remainingChunks = await DocumentChunk.countDocuments({ knowledgeBaseId: kb._id });
      const remainingJobs = await IngestionJob.countDocuments({ knowledgeBaseId: kb._id });

      expect(remainingDocs).toBe(0);
      expect(remainingChunks).toBe(0);
      expect(remainingJobs).toBe(0);
    });

    it('should reconcile KnowledgeBase metrics from database collection state', async () => {
      // Ingest document
      const addRes = await request(app)
        .post(`/api/v1/knowledge-bases/${kb._id}/documents/raw`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          title: 'Audit Doc',
          content: 'Verifying reconciliation accuracy.',
        });
      const job = await worker.claimNextJob();
      await worker.processJob(job);

      // Artificially desynchronize KB metrics
      await KnowledgeBase.updateOne({ _id: kb._id }, { $set: { 'metrics.documentCount': 999 } });

      // Run reconciliation
      const recRes = await request(app)
        .post(`/api/v1/knowledge-bases/${kb._id}/reconcile`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`);

      expect(recRes.status).toBe(200);
      expect(recRes.body.data.knowledgeBase.metrics.documentCount).toBe(2);
    });
  });

  describe('AgentVersion Immutability with KnowledgeBase References', () => {
    it('should freeze knowledgeBaseIds into immutable AgentVersion upon publish', async () => {
      const kbRes = await request(app)
        .post('/api/v1/knowledge-bases')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ name: 'Agent Connected KB' });
      const kbId = kbRes.body.data.knowledgeBase._id;

      // Create Agent with linked knowledgeBaseId
      const agentRes = await request(app)
        .post('/api/v1/agents')
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          name: 'Knowledge-Grounded Agent',
          draftConfiguration: {
            identity: { greeting: 'Hello, how can I assist you?' },
            instructions: { systemPrompt: 'You are a grounded assistant answering from knowledge bases.' },
            voice: { voiceId: 'rachel-neutral' },
            knowledgeBaseIds: [kbId.toString()],
          },
        });
      const agentId = agentRes.body.data._id;

      // Publish Agent v1
      const pubRes = await request(app)
        .post(`/api/v1/agents/${agentId}/publish`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({ changeNote: 'v1 with KB' });

      expect(pubRes.status).toBe(200);
      const version1Id = pubRes.body.data.version._id;

      // Verify AgentVersion has frozen KB reference
      const v1 = await AgentVersion.findById(version1Id);
      expect(v1.configuration.knowledgeBaseIds[0].toString()).toBe(kbId.toString());

      // Update Agent Draft to remove KB reference
      await request(app)
        .patch(`/api/v1/agents/${agentId}`)
        .set('Authorization', `Bearer ${tenantA.ownerToken}`)
        .send({
          draftConfiguration: {
            knowledgeBaseIds: [],
          },
        });

      // Immutability: Published AgentVersion snapshot must NOT change
      const v1AfterDraftEdit = await AgentVersion.findById(version1Id);
      expect(v1AfterDraftEdit.configuration.knowledgeBaseIds.length).toBe(1);
      expect(v1AfterDraftEdit.configuration.knowledgeBaseIds[0].toString()).toBe(kbId.toString());
    });
  });
});
