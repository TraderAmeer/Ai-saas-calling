const express = require('express');
const telephonyController = require('../controllers/telephony.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');
const validate = require('../middleware/validate.middleware');
const {
  provisionNumberSchema,
  updateNumberSchema,
  initiateCallSchema,
  listCallsQuerySchema,
  listNumbersQuerySchema,
  analyticsQuerySchema,
} = require('../validators/telephony.validator');

const router = express.Router();

// ==========================================
// Public Carrier & Lead Callback Endpoints
router.post('/webhooks/:provider/inbound', telephonyController.handleInboundWebhook);
router.post('/webhooks/:provider/status', telephonyController.handleStatusWebhook);
router.post('/leads/instant-callback', telephonyController.handleLeadInstantCallback);

// ==========================================
// Authenticated SaaS Platform Endpoints
// ==========================================
router.use(requireAuth);

// Phone Numbers
router.get(
  '/numbers',
  authorizeRoles('owner', 'admin', 'manager', 'agent', 'viewer'),
  validate(listNumbersQuerySchema),
  telephonyController.listNumbers
);

router.get(
  '/numbers/available',
  authorizeRoles('owner', 'admin', 'manager'),
  telephonyController.searchAvailableNumbers
);

router.post(
  '/numbers/provision',
  authorizeRoles('owner', 'admin'),
  validate(provisionNumberSchema),
  telephonyController.provisionNumber
);

router.patch(
  '/numbers/:id',
  authorizeRoles('owner', 'admin'),
  validate(updateNumberSchema),
  telephonyController.updateNumber
);

router.delete(
  '/numbers/:id',
  authorizeRoles('owner', 'admin'),
  telephonyController.releaseNumber
);

// Calls
router.post(
  '/calls',
  authorizeRoles('owner', 'admin', 'manager', 'agent'),
  validate(initiateCallSchema),
  telephonyController.initiateCall
);

router.get(
  '/calls',
  authorizeRoles('owner', 'admin', 'manager', 'agent', 'viewer'),
  validate(listCallsQuerySchema),
  telephonyController.listCalls
);

router.get(
  '/calls/:id',
  authorizeRoles('owner', 'admin', 'manager', 'agent', 'viewer'),
  telephonyController.getCallById
);

router.get(
  '/calls/:id/events',
  authorizeRoles('owner', 'admin', 'manager', 'agent', 'viewer'),
  telephonyController.getCallEvents
);

router.post(
  '/calls/:id/terminate',
  authorizeRoles('owner', 'admin', 'manager'),
  telephonyController.terminateCall
);

// Analytics
router.get(
  '/analytics/overview',
  authorizeRoles('owner', 'admin', 'manager'),
  validate(analyticsQuerySchema),
  telephonyController.getAnalyticsOverview
);

router.get(
  '/analytics/by-agent',
  authorizeRoles('owner', 'admin', 'manager'),
  validate(analyticsQuerySchema),
  telephonyController.getAnalyticsByAgent
);

module.exports = router;
