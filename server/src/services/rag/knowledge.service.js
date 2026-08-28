const crypto = require('crypto');
const path = require('path');
const KnowledgeBase = require('../../models/KnowledgeBase');
const Document = require('../../models/Document');
const DocumentChunk = require('../../models/DocumentChunk');
const IngestionJob = require('../../models/IngestionJob');
const { getStorageService } = require('./storage/storage.service');
const { getEmbeddingProvider } = require('./embeddings/embedding.provider');
const { getVectorStore } = require('./vectorStore/vector.store');
const AppError = require('../../utils/AppError');
const logger = require('../../utils/logger');

// 1. Create Knowledge Base
const createKnowledgeBase = async ({
  organizationId,
  name,
  description,
  configuration,
  embeddingProfile,
  userId,
}) => {
  const existing = await KnowledgeBase.findOne({
    organizationId,
    name: new RegExp(`^${name.trim()}$`, 'i'),
  });

  if (existing) {
    throw new AppError(
      `Knowledge base with name "${name.trim()}" already exists`,
      409,
      'DUPLICATE_NAME'
    );
  }

  const knowledgeBase = await KnowledgeBase.create({
    organizationId,
    name: name.trim(),
    description: (description || '').trim(),
    configuration: configuration || {},
    embeddingProfile: embeddingProfile || {
      profileId: 'default-v1',
      provider: 'default',
      model: 'text-embedding-3-small',
      dimensions: 1536,
      version: 1,
    },
    createdBy: userId,
    updatedBy: userId,
  });

  return knowledgeBase;
};

// 2. List Knowledge Bases
const listKnowledgeBases = async ({ organizationId, page = 1, limit = 10, search }) => {
  const filter = { organizationId };

  if (search) {
    filter.name = { $regex: search, $options: 'i' };
  }

  const skip = (page - 1) * limit;

  const [knowledgeBases, total] = await Promise.all([
    KnowledgeBase.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    KnowledgeBase.countDocuments(filter),
  ]);

  return {
    knowledgeBases,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

// 3. Get Knowledge Base by ID
const getKnowledgeBaseById = async ({ organizationId, knowledgeBaseId }) => {
  const knowledgeBase = await KnowledgeBase.findOne({
    _id: knowledgeBaseId,
    organizationId,
  });

  if (!knowledgeBase) {
    throw new AppError('Knowledge base not found', 404, 'NOT_FOUND');
  }

  return knowledgeBase;
};

// 4. Update Knowledge Base
const updateKnowledgeBase = async ({
  organizationId,
  knowledgeBaseId,
  name,
  description,
  configuration,
  userId,
}) => {
  const knowledgeBase = await KnowledgeBase.findOne({
    _id: knowledgeBaseId,
    organizationId,
  });

  if (!knowledgeBase) {
    throw new AppError('Knowledge base not found', 404, 'NOT_FOUND');
  }

  if (name && name.trim() !== knowledgeBase.name) {
    const existing = await KnowledgeBase.findOne({
      _id: { $ne: knowledgeBaseId },
      organizationId,
      name: new RegExp(`^${name.trim()}$`, 'i'),
    });
    if (existing) {
      throw new AppError(`Knowledge base with name "${name.trim()}" already exists`, 409, 'DUPLICATE_NAME');
    }
    knowledgeBase.name = name.trim();
  }

  if (description !== undefined) knowledgeBase.description = description.trim();
  if (configuration) {
    knowledgeBase.configuration = {
      ...knowledgeBase.configuration,
      ...configuration,
    };
  }

  knowledgeBase.updatedBy = userId;
  await knowledgeBase.save();

  return knowledgeBase;
};

// 5. Delete Knowledge Base (Cascading)
const deleteKnowledgeBase = async ({ organizationId, knowledgeBaseId }) => {
  const knowledgeBase = await KnowledgeBase.findOne({
    _id: knowledgeBaseId,
    organizationId,
  });

  if (!knowledgeBase) {
    throw new AppError('Knowledge base not found', 404, 'NOT_FOUND');
  }

  const storage = getStorageService();
  const vectorStore = getVectorStore();

  // Find all documents to clean up stored files
  const documents = await Document.find({
    knowledgeBaseId,
    organizationId,
  }).select('storageKey');

  for (const doc of documents) {
    if (doc.storageKey) {
      await storage.deleteFile(doc.storageKey);
    }
  }

  // Cascade delete in MongoDB
  await Promise.all([
    Document.deleteMany({ knowledgeBaseId, organizationId }),
    vectorStore.deleteKnowledgeBaseChunks(knowledgeBaseId, organizationId),
    IngestionJob.deleteMany({ knowledgeBaseId, organizationId }),
    KnowledgeBase.deleteOne({ _id: knowledgeBaseId, organizationId }),
  ]);

  return { success: true };
};

// 6. Reconcile Knowledge Base Metrics
const reconcileKnowledgeBaseMetrics = async ({ organizationId, knowledgeBaseId }) => {
  const knowledgeBase = await KnowledgeBase.findOne({
    _id: knowledgeBaseId,
    organizationId,
  });

  if (!knowledgeBase) {
    throw new AppError('Knowledge base not found', 404, 'NOT_FOUND');
  }

  // Compute actual document count, total chunks, and tokens via aggregation
  const [docCount, chunkStats] = await Promise.all([
    Document.countDocuments({ knowledgeBaseId, organizationId, status: 'indexed' }),
    DocumentChunk.aggregate([
      { $match: { knowledgeBaseId: knowledgeBase._id, organizationId } },
      {
        $group: {
          _id: null,
          totalChunks: { $sum: 1 },
          totalTokens: { $sum: '$tokenCount' },
        },
      },
    ]),
  ]);

  const totalChunks = chunkStats[0]?.totalChunks || 0;
  const totalTokens = chunkStats[0]?.totalTokens || 0;

  knowledgeBase.metrics = {
    documentCount: docCount,
    totalChunks,
    totalTokens,
    lastReconciledAt: new Date(),
  };

  await knowledgeBase.save();

  return knowledgeBase;
};

// Helper: Generates unique document name if duplicate exists
const getUniqueDocumentName = async (organizationId, knowledgeBaseId, baseName) => {
  let finalName = baseName;
  let counter = 1;
  const ext = path.extname(baseName);
  const rawBase = path.basename(baseName, ext);

  while (
    await Document.exists({
      organizationId,
      knowledgeBaseId,
      name: finalName,
    })
  ) {
    finalName = `${rawBase} (${counter})${ext}`;
    counter++;
  }

  return finalName;
};

// 7. Upload File Document (Asynchronous)
const uploadDocument = async ({
  organizationId,
  knowledgeBaseId,
  file,
  replaceExisting = false,
  userId,
}) => {
  const knowledgeBase = await KnowledgeBase.findOne({
    _id: knowledgeBaseId,
    organizationId,
  });

  if (!knowledgeBase) {
    throw new AppError('Knowledge base not found', 404, 'NOT_FOUND');
  }

  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new AppError('No file provided or file is empty', 400, 'FILE_EMPTY');
  }

  // Detect source type
  const originalName = file.originalname || 'document.txt';
  const ext = path.extname(originalName).toLowerCase();
  let sourceType = 'txt';
  if (ext === '.pdf' || file.mimetype === 'application/pdf') sourceType = 'pdf';
  else if (ext === '.docx' || file.mimetype.includes('wordprocessingml')) sourceType = 'docx';
  else if (ext === '.md' || ext === '.markdown') sourceType = 'markdown';
  else if (ext === '.txt' || file.mimetype === 'text/plain') sourceType = 'txt';
  else {
    throw new AppError(`Unsupported file format (${ext}). Supported: PDF, DOCX, TXT, Markdown`, 400, 'INVALID_FILE_TYPE');
  }

  const storage = getStorageService();
  const uuid = crypto.randomUUID();
  const storageKey = `uploads/${organizationId}/${uuid}.bin`;

  // Save raw file buffer
  await storage.saveFile(file.buffer, storageKey, file.mimetype);

  let document;
  const existingDoc = await Document.findOne({
    organizationId,
    knowledgeBaseId,
    name: originalName,
  });

  if (existingDoc && replaceExisting) {
    // Delete old stored file
    if (existingDoc.storageKey) {
      await storage.deleteFile(existingDoc.storageKey);
    }
    // Update existing document record
    existingDoc.sourceType = sourceType;
    existingDoc.mimeType = file.mimetype;
    existingDoc.fileSize = file.size;
    existingDoc.storageKey = storageKey;
    existingDoc.status = 'pending';
    existingDoc.processingError = null;
    existingDoc.retryCount = 0;
    existingDoc.uploadedBy = userId;
    document = await existingDoc.save();
  } else {
    const finalDocName = existingDoc
      ? await getUniqueDocumentName(organizationId, knowledgeBaseId, originalName)
      : originalName;

    document = await Document.create({
      organizationId,
      knowledgeBaseId,
      name: finalDocName,
      sourceType,
      mimeType: file.mimetype,
      fileSize: file.size,
      storageKey,
      status: 'pending',
      uploadedBy: userId,
    });
  }

  // Enqueue Ingestion Job
  const job = await IngestionJob.create({
    organizationId,
    knowledgeBaseId,
    documentId: document._id,
    status: 'queued',
  });

  return {
    document,
    jobId: job._id,
  };
};

// 8. Ingest Raw Text / FAQ Snippet
const ingestRawText = async ({
  organizationId,
  knowledgeBaseId,
  title,
  content,
  sourceType = 'raw_text',
  userId,
}) => {
  const knowledgeBase = await KnowledgeBase.findOne({
    _id: knowledgeBaseId,
    organizationId,
  });

  if (!knowledgeBase) {
    throw new AppError('Knowledge base not found', 404, 'NOT_FOUND');
  }

  if (!content || !content.trim()) {
    throw new AppError('Content is required for raw text ingestion', 400, 'EMPTY_CONTENT');
  }

  const cleanTitle = (title || 'Raw Snippet').trim();
  const finalTitle = await getUniqueDocumentName(organizationId, knowledgeBaseId, `${cleanTitle}.txt`);

  const storage = getStorageService();
  const uuid = crypto.randomUUID();
  const storageKey = `uploads/${organizationId}/${uuid}.bin`;
  const buffer = Buffer.from(content, 'utf-8');

  await storage.saveFile(buffer, storageKey, 'text/plain');

  const document = await Document.create({
    organizationId,
    knowledgeBaseId,
    name: finalTitle,
    sourceType,
    mimeType: 'text/plain',
    fileSize: buffer.length,
    storageKey,
    status: 'pending',
    uploadedBy: userId,
  });

  const job = await IngestionJob.create({
    organizationId,
    knowledgeBaseId,
    documentId: document._id,
    status: 'queued',
  });

  return {
    document,
    jobId: job._id,
  };
};

// 9. List Documents in Knowledge Base
const listDocuments = async ({
  organizationId,
  knowledgeBaseId,
  page = 1,
  limit = 10,
  status,
}) => {
  const filter = { organizationId, knowledgeBaseId };
  if (status) filter.status = status;

  const skip = (page - 1) * limit;

  const [documents, total] = await Promise.all([
    Document.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Document.countDocuments(filter),
  ]);

  return {
    documents,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

// 10. Get Document by ID
const getDocumentById = async ({ organizationId, knowledgeBaseId, documentId }) => {
  const document = await Document.findOne({
    _id: documentId,
    knowledgeBaseId,
    organizationId,
  });

  if (!document) {
    throw new AppError('Document not found', 404, 'NOT_FOUND');
  }

  return document;
};

// 11. Get Document Chunks (Inspector)
const getDocumentChunks = async ({
  organizationId,
  knowledgeBaseId,
  documentId,
  page = 1,
  limit = 20,
}) => {
  const document = await Document.findOne({
    _id: documentId,
    knowledgeBaseId,
    organizationId,
  });

  if (!document) {
    throw new AppError('Document not found', 404, 'NOT_FOUND');
  }

  const filter = { organizationId, knowledgeBaseId, documentId };
  const skip = (page - 1) * limit;

  const [chunks, total] = await Promise.all([
    DocumentChunk.find(filter)
      .sort({ chunkIndex: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    DocumentChunk.countDocuments(filter),
  ]);

  return {
    chunks,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

// 12. Retry Failed Document Ingestion
const retryDocumentIngestion = async ({ organizationId, knowledgeBaseId, documentId }) => {
  const document = await Document.findOne({
    _id: documentId,
    knowledgeBaseId,
    organizationId,
  });

  if (!document) {
    throw new AppError('Document not found', 404, 'NOT_FOUND');
  }

  document.status = 'pending';
  document.processingError = null;
  await document.save();

  // Create or reset IngestionJob
  const job = await IngestionJob.findOneAndUpdate(
    { organizationId, knowledgeBaseId, documentId },
    {
      $set: {
        status: 'queued',
        attempts: 0,
        lockedAt: null,
        lockedBy: null,
        error: null,
      },
    },
    { upsert: true, new: true }
  );

  return {
    document,
    jobId: job._id,
  };
};

// 13. Delete Document
const deleteDocument = async ({ organizationId, knowledgeBaseId, documentId }) => {
  const document = await Document.findOne({
    _id: documentId,
    knowledgeBaseId,
    organizationId,
  });

  if (!document) {
    throw new AppError('Document not found', 404, 'NOT_FOUND');
  }

  const storage = getStorageService();
  const vectorStore = getVectorStore();

  // Delete stored file
  if (document.storageKey) {
    await storage.deleteFile(document.storageKey);
  }

  // Delete chunks in vector store
  const deletedChunksCount = await vectorStore.deleteDocumentChunks(documentId, organizationId);

  // Decrement KnowledgeBase metrics if document was indexed
  if (document.status === 'indexed') {
    await KnowledgeBase.updateOne(
      { _id: knowledgeBaseId, organizationId },
      {
        $inc: {
          'metrics.documentCount': -1,
          'metrics.totalChunks': -deletedChunksCount,
          'metrics.totalTokens': -(document.tokenCount || 0),
        },
      }
    );
  }

  // Remove queued jobs and document record
  await Promise.all([
    IngestionJob.deleteMany({ documentId, organizationId }),
    Document.deleteOne({ _id: documentId, organizationId }),
  ]);

  return { success: true };
};

// 14. Semantic Search / Query
const semanticSearch = async ({
  organizationId,
  knowledgeBaseId,
  query,
  topK,
  threshold,
}) => {
  const knowledgeBase = await KnowledgeBase.findOne({
    _id: knowledgeBaseId,
    organizationId,
  });

  if (!knowledgeBase) {
    throw new AppError('Knowledge base not found', 404, 'NOT_FOUND');
  }

  const profile = knowledgeBase.embeddingProfile || {
    profileId: 'default-v1',
    provider: 'default',
    dimensions: 1536,
  };

  const config = knowledgeBase.configuration || {};
  const effectiveTopK = topK || config.topK || 4;
  const effectiveThreshold = threshold !== undefined ? threshold : config.similarityThreshold || 0.65;

  // 1. Generate query embedding
  const embedder = getEmbeddingProvider(profile);
  const queryVector = await embedder.generateEmbedding(query);

  // 2. Perform vector similarity search
  const vectorStore = getVectorStore();
  const results = await vectorStore.similaritySearch({
    organizationId,
    knowledgeBaseId: knowledgeBase._id,
    profileId: profile.profileId,
    queryVector,
    topK: effectiveTopK,
    threshold: effectiveThreshold,
  });

  return {
    query,
    knowledgeBaseId,
    profileId: profile.profileId,
    resultsCount: results.length,
    results,
  };
};

module.exports = {
  createKnowledgeBase,
  listKnowledgeBases,
  getKnowledgeBaseById,
  updateKnowledgeBase,
  deleteKnowledgeBase,
  reconcileKnowledgeBaseMetrics,
  uploadDocument,
  ingestRawText,
  listDocuments,
  getDocumentById,
  getDocumentChunks,
  retryDocumentIngestion,
  deleteDocument,
  semanticSearch,
};
