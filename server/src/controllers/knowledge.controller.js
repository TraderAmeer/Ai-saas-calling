const knowledgeService = require('../services/rag/knowledge.service');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

// 1. Create Knowledge Base
const createKnowledgeBase = asyncHandler(async (req, res) => {
  const knowledgeBase = await knowledgeService.createKnowledgeBase({
    organizationId: req.auth.organizationId,
    name: req.body.name,
    description: req.body.description,
    configuration: req.body.configuration,
    embeddingProfile: req.body.embeddingProfile,
    userId: req.auth.userId,
  });

  res.status(201).json({
    success: true,
    data: { knowledgeBase },
  });
});

// 2. List Knowledge Bases
const listKnowledgeBases = asyncHandler(async (req, res) => {
  const result = await knowledgeService.listKnowledgeBases({
    organizationId: req.auth.organizationId,
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

// 3. Get Knowledge Base by ID
const getKnowledgeBaseById = asyncHandler(async (req, res) => {
  const knowledgeBase = await knowledgeService.getKnowledgeBaseById({
    organizationId: req.auth.organizationId,
    knowledgeBaseId: req.params.id,
  });

  res.status(200).json({
    success: true,
    data: { knowledgeBase },
  });
});

// 4. Update Knowledge Base
const updateKnowledgeBase = asyncHandler(async (req, res) => {
  const knowledgeBase = await knowledgeService.updateKnowledgeBase({
    organizationId: req.auth.organizationId,
    knowledgeBaseId: req.params.id,
    name: req.body.name,
    description: req.body.description,
    configuration: req.body.configuration,
    userId: req.auth.userId,
  });

  res.status(200).json({
    success: true,
    data: { knowledgeBase },
  });
});

// 5. Delete Knowledge Base
const deleteKnowledgeBase = asyncHandler(async (req, res) => {
  await knowledgeService.deleteKnowledgeBase({
    organizationId: req.auth.organizationId,
    knowledgeBaseId: req.params.id,
  });

  res.status(200).json({
    success: true,
    message: 'Knowledge base and all associated documents successfully deleted',
  });
});

// 6. Reconcile Knowledge Base Metrics
const reconcileKnowledgeBase = asyncHandler(async (req, res) => {
  const knowledgeBase = await knowledgeService.reconcileKnowledgeBaseMetrics({
    organizationId: req.auth.organizationId,
    knowledgeBaseId: req.params.id,
  });

  res.status(200).json({
    success: true,
    data: { knowledgeBase },
  });
});

// 7. Upload File Document (202 Accepted)
const uploadDocument = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('File is required for upload', 400, 'FILE_REQUIRED');
  }

  const replaceExisting = req.body.replaceExisting === 'true' || req.body.replaceExisting === true;

  const result = await knowledgeService.uploadDocument({
    organizationId: req.auth.organizationId,
    knowledgeBaseId: req.params.id,
    file: req.file,
    replaceExisting,
    userId: req.auth.userId,
  });

  res.status(202).json({
    success: true,
    message: 'Document accepted for background ingestion and vector indexing',
    data: result,
  });
});

// 8. Ingest Raw Text (202 Accepted)
const ingestRawText = asyncHandler(async (req, res) => {
  const result = await knowledgeService.ingestRawText({
    organizationId: req.auth.organizationId,
    knowledgeBaseId: req.params.id,
    title: req.body.title,
    content: req.body.content,
    sourceType: req.body.sourceType,
    userId: req.auth.userId,
  });

  res.status(202).json({
    success: true,
    message: 'Raw text snippet accepted for background ingestion and vector indexing',
    data: result,
  });
});

// 9. List Documents in Knowledge Base
const listDocuments = asyncHandler(async (req, res) => {
  const result = await knowledgeService.listDocuments({
    organizationId: req.auth.organizationId,
    knowledgeBaseId: req.params.id,
    page: req.query.page,
    limit: req.query.limit,
    status: req.query.status,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

// 10. Get Document by ID
const getDocumentById = asyncHandler(async (req, res) => {
  const document = await knowledgeService.getDocumentById({
    organizationId: req.auth.organizationId,
    knowledgeBaseId: req.params.id,
    documentId: req.params.docId,
  });

  res.status(200).json({
    success: true,
    data: { document },
  });
});

// 11. Get Document Chunks (Inspector)
const getDocumentChunks = asyncHandler(async (req, res) => {
  const result = await knowledgeService.getDocumentChunks({
    organizationId: req.auth.organizationId,
    knowledgeBaseId: req.params.id,
    documentId: req.params.docId,
    page: req.query.page,
    limit: req.query.limit,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

// 12. Retry Document Ingestion
const retryDocument = asyncHandler(async (req, res) => {
  const result = await knowledgeService.retryDocumentIngestion({
    organizationId: req.auth.organizationId,
    knowledgeBaseId: req.params.id,
    documentId: req.params.docId,
  });

  res.status(202).json({
    success: true,
    message: 'Document re-queued for background ingestion',
    data: result,
  });
});

// 13. Delete Document
const deleteDocument = asyncHandler(async (req, res) => {
  await knowledgeService.deleteDocument({
    organizationId: req.auth.organizationId,
    knowledgeBaseId: req.params.id,
    documentId: req.params.docId,
  });

  res.status(200).json({
    success: true,
    message: 'Document and associated vector chunks successfully deleted',
  });
});

// 14. Semantic Search Query
const semanticSearch = asyncHandler(async (req, res) => {
  const result = await knowledgeService.semanticSearch({
    organizationId: req.auth.organizationId,
    knowledgeBaseId: req.params.id,
    query: req.body.query,
    topK: req.body.topK,
    threshold: req.body.threshold,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

module.exports = {
  createKnowledgeBase,
  listKnowledgeBases,
  getKnowledgeBaseById,
  updateKnowledgeBase,
  deleteKnowledgeBase,
  reconcileKnowledgeBase,
  uploadDocument,
  ingestRawText,
  listDocuments,
  getDocumentById,
  getDocumentChunks,
  retryDocument,
  deleteDocument,
  semanticSearch,
};
