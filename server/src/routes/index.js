const express = require('express');
const authRoutes = require('./auth.routes');
const organizationRoutes = require('./organization.routes');
const agentRoutes = require('./agent.routes');
const knowledgeRoutes = require('./knowledge.routes');
const conversationRoutes = require('./conversation.routes');
const telephonyRoutes = require('./telephony.routes');
const customModelRoutes = require('./custom-model.routes');
const benchmarkRoutes = require('./benchmark.routes');
const leadRoutes = require('./lead.routes');
const leadController = require('../controllers/lead.controller');
const validate = require('../middleware/validate.middleware');
const { speedToLeadSchema } = require('../validators/lead.validator');
const { speedToLeadLimiter } = require('../middleware/rateLimit.middleware');

const router = express.Router();

// Public Speed-to-Lead Endpoint: POST /api/v1/speed-to-lead
router.post(
  '/speed-to-lead',
  speedToLeadLimiter,
  validate(speedToLeadSchema),
  leadController.handleSpeedToLead
);

router.use('/auth', authRoutes);
router.use('/organizations', organizationRoutes);
router.use('/agents', agentRoutes);
router.use('/knowledge-bases', knowledgeRoutes);
router.use('/conversations', conversationRoutes);
router.use('/telephony', telephonyRoutes);
router.use('/custom-models', customModelRoutes);
router.use('/benchmarks', benchmarkRoutes);
router.use('/leads', leadRoutes);

module.exports = router;

