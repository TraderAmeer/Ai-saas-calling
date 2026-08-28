const express = require('express');
const leadController = require('../controllers/lead.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');
const validate = require('../middleware/validate.middleware');
const { speedToLeadLimiter } = require('../middleware/rateLimit.middleware');
const {
  speedToLeadSchema,
  listLeadsQuerySchema,
  updateLeadSchema,
  leadCallSchema,
  leadWhatsAppSchema,
} = require('../validators/lead.validator');

const router = express.Router();

// ==========================================
// Public Speed-to-Lead Ingestion Endpoint
// ==========================================
router.post(
  '/speed-to-lead',
  speedToLeadLimiter,
  validate(speedToLeadSchema),
  leadController.handleSpeedToLead
);

// ==========================================
// Authenticated Lead Management Dashboard
// ==========================================
router.use(requireAuth);

router.get(
  '/',
  authorizeRoles('owner', 'admin', 'manager', 'agent', 'viewer'),
  validate(listLeadsQuerySchema),
  leadController.listLeads
);

router.get(
  '/:id',
  authorizeRoles('owner', 'admin', 'manager', 'agent', 'viewer'),
  leadController.getLeadById
);

router.patch(
  '/:id',
  authorizeRoles('owner', 'admin', 'manager'),
  validate(updateLeadSchema),
  leadController.updateLead
);

router.post(
  '/:id/call',
  authorizeRoles('owner', 'admin', 'manager', 'agent'),
  validate(leadCallSchema),
  leadController.initiateLeadCall
);

router.post(
  '/:id/whatsapp',
  authorizeRoles('owner', 'admin', 'manager', 'agent'),
  validate(leadWhatsAppSchema),
  leadController.sendLeadWhatsApp
);

module.exports = router;
