const express = require('express');
const multer = require('multer');
const knowledgeController = require('../controllers/knowledge.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');
const validate = require('../middleware/validate.middleware');
const {
  createKnowledgeBaseSchema,
  updateKnowledgeBaseSchema,
  ingestRawTextSchema,
  queryKnowledgeBaseSchema,
  listKnowledgeBasesQuerySchema,
  listDocumentsQuerySchema,
} = require('../validators/knowledge.validator');
const AppError = require('../utils/AppError');

const router = express.Router();

// Configure Multer with in-memory buffer and 20MB limit
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'text/plain',
      'text/markdown',
      'application/octet-stream',
    ];
    if (allowedMimes.includes(file.mimetype) || file.originalname.match(/\.(pdf|docx|txt|md|markdown)$/i)) {
      cb(null, true);
    } else {
      cb(new AppError('Invalid file type. Only PDF, DOCX, TXT, and Markdown files are supported.', 400, 'INVALID_MIME_TYPE'));
    }
  },
});

// All routes require authentication
router.use(requireAuth);

// 1. List Knowledge Bases
router.get('/', validate(listKnowledgeBasesQuerySchema), knowledgeController.listKnowledgeBases);

// 2. Create Knowledge Base
router.post(
  '/',
  authorizeRoles('owner', 'admin', 'manager'),
  validate(createKnowledgeBaseSchema),
  knowledgeController.createKnowledgeBase
);

// 3. Get Knowledge Base by ID
router.get('/:id', knowledgeController.getKnowledgeBaseById);

// 4. Update Knowledge Base
router.patch(
  '/:id',
  authorizeRoles('owner', 'admin', 'manager'),
  validate(updateKnowledgeBaseSchema),
  knowledgeController.updateKnowledgeBase
);

// 5. Delete Knowledge Base
router.delete(
  '/:id',
  authorizeRoles('owner', 'admin'),
  knowledgeController.deleteKnowledgeBase
);

// 6. Reconcile Knowledge Base Metrics
router.post(
  '/:id/reconcile',
  authorizeRoles('owner', 'admin'),
  knowledgeController.reconcileKnowledgeBase
);

// 7. List Documents in Knowledge Base
router.get(
  '/:id/documents',
  validate(listDocumentsQuerySchema),
  knowledgeController.listDocuments
);

// 8. Upload Document File (Async 202)
router.post(
  '/:id/documents/upload',
  authorizeRoles('owner', 'admin', 'manager'),
  upload.single('file'),
  knowledgeController.uploadDocument
);

// 9. Ingest Raw Text (Async 202)
router.post(
  '/:id/documents/raw',
  authorizeRoles('owner', 'admin', 'manager'),
  validate(ingestRawTextSchema),
  knowledgeController.ingestRawText
);

// 10. Get Document by ID
router.get('/:id/documents/:docId', knowledgeController.getDocumentById);

// 11. Inspect Document Chunks
router.get('/:id/documents/:docId/chunks', knowledgeController.getDocumentChunks);

// 12. Retry Failed Document Ingestion
router.post(
  '/:id/documents/:docId/retry',
  authorizeRoles('owner', 'admin', 'manager'),
  knowledgeController.retryDocument
);

// 13. Delete Document
router.delete(
  '/:id/documents/:docId',
  authorizeRoles('owner', 'admin', 'manager'),
  knowledgeController.deleteDocument
);

// 14. Semantic Search Query
router.post(
  '/:id/query',
  validate(queryKnowledgeBaseSchema),
  knowledgeController.semanticSearch
);

module.exports = router;
