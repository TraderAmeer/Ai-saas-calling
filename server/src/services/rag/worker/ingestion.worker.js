const os = require('os');
const IngestionJob = require('../../../models/IngestionJob');
const Document = require('../../../models/Document');
const KnowledgeBase = require('../../../models/KnowledgeBase');
const { getStorageService } = require('../storage/storage.service');
const { extractDocumentContent } = require('../extractors/document.extractor');
const { chunkDocument } = require('../chunker');
const { getEmbeddingProvider } = require('../embeddings/embedding.provider');
const { getVectorStore } = require('../vectorStore/vector.store');
const logger = require('../../../utils/logger');

const LOCK_EXPIRY_MS = 60000; // 60 seconds lock timeout

class IngestionWorker {
  constructor(options = {}) {
    this.workerId = options.workerId || `worker_${os.hostname()}_${process.pid}_${Math.random().toString(36).slice(2, 8)}`;
    this.pollIntervalMs = options.pollIntervalMs || 2000;
    this.isRunning = false;
    this.timer = null;
  }

  /**
   * Atomically claims the next available queued job or an expired locked job
   */
  async claimNextJob() {
    const now = new Date();
    const expiryThreshold = new Date(now.getTime() - LOCK_EXPIRY_MS);

    return await IngestionJob.findOneAndUpdate(
      {
        $or: [
          { status: 'queued' },
          { status: 'processing', lockedAt: { $lt: expiryThreshold } },
        ],
      },
      {
        $set: {
          status: 'processing',
          lockedAt: now,
          lockedBy: this.workerId,
        },
        $inc: { attempts: 1 },
      },
      {
        sort: { createdAt: 1 },
        new: true,
      }
    );
  }

  /**
   * Processes a single ingestion job end-to-end
   */
  async processJob(job) {
    if (!job) return null;

    logger.info(`[Worker ${this.workerId}] Processing IngestionJob ${job._id} for Document ${job.documentId}`);

    const storage = getStorageService();
    const vectorStore = getVectorStore();

    try {
      // 1. Fetch Document and KnowledgeBase
      const document = await Document.findOne({
        _id: job.documentId,
        organizationId: job.organizationId,
      });

      if (!document) {
        // Document was deleted while job was queued
        job.status = 'completed';
        job.completedAt = new Date();
        await job.save();
        return;
      }

      const knowledgeBase = await KnowledgeBase.findOne({
        _id: job.knowledgeBaseId,
        organizationId: job.organizationId,
      });

      if (!knowledgeBase) {
        throw new Error(`KnowledgeBase ${job.knowledgeBaseId} not found`);
      }

      // Check if document was already counted in KB metrics before processing
      const wasAlreadyCounted = document.processedAt !== null;
      const previousChunkCount = document.chunkCount || 0;
      const previousTokenCount = document.tokenCount || 0;

      // 2. Read stored file buffer
      document.status = 'extracting';
      await document.save();

      const fileBuffer = await storage.readFile(document.storageKey);

      // 3. Extract text content
      const extracted = await extractDocumentContent(
        fileBuffer,
        document.sourceType,
        document.mimeType
      );

      document.characterCount = extracted.text.length;
      document.status = 'chunking';
      await document.save();

      // 4. Chunk document text
      const config = knowledgeBase.configuration || {};
      const rawChunks = chunkDocument({
        documentId: document._id.toString(),
        text: extracted.text,
        chunkSize: config.chunkSize || 500,
        chunkOverlap: config.chunkOverlap || 50,
        metadata: {
          documentName: document.name,
          sourceType: document.sourceType,
          pageNumber: extracted.pageCount || null,
        },
      });

      if (rawChunks.length === 0) {
        throw new Error('Document produced zero readable chunks');
      }

      document.status = 'embedding';
      await document.save();

      // 5. Generate vector embeddings
      const profile = knowledgeBase.embeddingProfile || {
        profileId: 'default-v1',
        provider: 'default',
        dimensions: 1536,
      };
      const embedder = getEmbeddingProvider(profile);
      const chunkTexts = rawChunks.map((c) => c.content);
      const embeddings = await embedder.generateBatchEmbeddings(chunkTexts);

      // 6. Build DocumentChunk models
      let totalTokensInDoc = 0;
      const chunksToInsert = rawChunks.map((chunk, idx) => {
        totalTokensInDoc += chunk.tokenCount;
        return {
          organizationId: job.organizationId,
          knowledgeBaseId: job.knowledgeBaseId,
          documentId: document._id,
          chunkId: chunk.chunkId,
          chunkIndex: chunk.chunkIndex,
          content: chunk.content,
          tokenCount: chunk.tokenCount,
          profileId: profile.profileId,
          dimensions: embedder.getDimensions(),
          embedding: embeddings[idx],
          metadata: chunk.metadata,
        };
      });

      // 7. Atomic Idempotent Replace: Remove old chunks -> Insert new chunks
      await vectorStore.deleteDocumentChunks(document._id, job.organizationId);
      await vectorStore.insertChunks(chunksToInsert);

      // 8. Finalize Document record
      document.status = 'indexed';
      document.processingError = null;
      document.chunkCount = chunksToInsert.length;
      document.tokenCount = totalTokensInDoc;
      document.embeddingProfileId = profile.profileId;
      document.processedAt = new Date();
      await document.save();

      // 9. Atomic metrics adjustment on KnowledgeBase
      const chunkDelta = chunksToInsert.length - previousChunkCount;
      const tokenDelta = totalTokensInDoc - previousTokenCount;
      const docDelta = wasAlreadyCounted ? 0 : 1;

      await KnowledgeBase.updateOne(
        { _id: knowledgeBase._id, organizationId: job.organizationId },
        {
          $inc: {
            'metrics.documentCount': docDelta,
            'metrics.totalChunks': chunkDelta,
            'metrics.totalTokens': tokenDelta,
          },
        }
      );

      // 10. Mark Job Completed
      job.status = 'completed';
      job.error = null;
      job.completedAt = new Date();
      await job.save();

      logger.info(
        `[Worker ${this.workerId}] Successfully indexed Document ${document._id} (${chunksToInsert.length} chunks, ${totalTokensInDoc} tokens)`
      );
    } catch (error) {
      logger.error(`[Worker ${this.workerId}] Ingestion failed for Job ${job._id}: ${error.message}`);

      // Update Document status
      await Document.updateOne(
        { _id: job.documentId, organizationId: job.organizationId },
        {
          $set: {
            status: 'failed',
            processingError: error.message,
            retryCount: job.attempts,
          },
        }
      );

      // Retry or fail job
      if (job.attempts < job.maxAttempts) {
        job.status = 'queued';
        job.lockedAt = null;
        job.lockedBy = null;
        job.error = error.message;
      } else {
        job.status = 'failed';
        job.error = error.message;
      }
      await job.save();
    }
  }

  /**
   * Starts background polling loop
   */
  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    logger.info(`[Worker ${this.workerId}] Ingestion worker started`);

    const poll = async () => {
      if (!this.isRunning) return;
      try {
        const job = await this.claimNextJob();
        if (job) {
          await this.processJob(job);
        }
      } catch (err) {
        logger.error(`[Worker ${this.workerId}] Polling error: ${err.message}`);
      } finally {
        if (this.isRunning) {
          this.timer = setTimeout(poll, this.pollIntervalMs);
        }
      }
    };

    poll();
  }

  /**
   * Graceful worker shutdown
   */
  stop() {
    this.isRunning = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    logger.info(`[Worker ${this.workerId}] Ingestion worker stopped`);
  }
}

let workerInstance = null;

const getIngestionWorker = (options) => {
  if (!workerInstance) {
    workerInstance = new IngestionWorker(options);
  }
  return workerInstance;
};

module.exports = {
  IngestionWorker,
  getIngestionWorker,
};
