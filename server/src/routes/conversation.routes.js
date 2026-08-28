const express = require('express');
const conversationController = require('../controllers/conversation.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');
const validate = require('../middleware/validate.middleware');
const {
  createSessionSchema,
  submitMessageSchema,
  listSessionsSchema,
  getSessionHistorySchema,
} = require('../validators/conversation.validator');

const router = express.Router();

// Apply authentication to all conversation routes
router.use(requireAuth);

// List sessions
router.get(
  '/sessions',
  authorizeRoles('owner', 'admin', 'manager', 'agent', 'viewer'),
  validate(listSessionsSchema),
  conversationController.listSessions
);

// Start conversation session
router.post(
  '/sessions',
  authorizeRoles('owner', 'admin', 'manager', 'agent'),
  validate(createSessionSchema),
  conversationController.createSession
);

// Get session history
router.get(
  '/sessions/:id',
  authorizeRoles('owner', 'admin', 'manager', 'agent', 'viewer'),
  validate(getSessionHistorySchema),
  conversationController.getSessionHistory
);

// Submit synchronous message turn
router.post(
  '/sessions/:id/messages',
  authorizeRoles('owner', 'admin', 'manager', 'agent'),
  validate(submitMessageSchema),
  conversationController.submitMessage
);

// Submit streaming message turn (SSE)
router.post(
  '/sessions/:id/messages/stream',
  authorizeRoles('owner', 'admin', 'manager', 'agent'),
  validate(submitMessageSchema),
  conversationController.streamMessage
);

module.exports = router;
