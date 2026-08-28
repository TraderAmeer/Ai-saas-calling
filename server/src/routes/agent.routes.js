const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');
const validate = require('../middleware/validate.middleware');
const agentController = require('../controllers/agent.controller');
const {
  createAgentSchema,
  updateAgentSchema,
  publishAgentSchema,
  listAgentsQuerySchema,
} = require('../validators/agent.validator');

// All agent routes require authenticated user context
router.use(requireAuth);

// 1. List Agents
router.get('/', validate(listAgentsQuerySchema), agentController.listAgents);

// 2. Create Agent (owner, admin, manager)
router.post(
  '/',
  authorizeRoles('owner', 'admin', 'manager'),
  validate(createAgentSchema),
  agentController.createAgent
);

// 3. Get Agent Details
router.get('/:id', agentController.getAgent);

// 4. Update Agent Draft (owner, admin, manager)
router.patch(
  '/:id',
  authorizeRoles('owner', 'admin', 'manager'),
  validate(updateAgentSchema),
  agentController.updateAgent
);

// 5. Publish Agent Version (owner, admin, manager)
router.post(
  '/:id/publish',
  authorizeRoles('owner', 'admin', 'manager'),
  validate(publishAgentSchema),
  agentController.publishAgent
);

// 6. Duplicate Agent (owner, admin, manager)
router.post(
  '/:id/duplicate',
  authorizeRoles('owner', 'admin', 'manager'),
  agentController.duplicateAgent
);

// 7. Archive Agent (owner, admin)
router.post(
  '/:id/archive',
  authorizeRoles('owner', 'admin'),
  agentController.archiveAgent
);
router.delete(
  '/:id',
  authorizeRoles('owner', 'admin'),
  agentController.archiveAgent
);

// 8. Restore Archived Agent (owner, admin)
router.post(
  '/:id/restore',
  authorizeRoles('owner', 'admin'),
  agentController.restoreAgent
);

// 9. Version History & Restore
router.get('/:id/versions', agentController.listVersions);
router.get('/:id/versions/:versionId', agentController.getVersion);
router.post(
  '/:id/versions/:versionId/restore',
  authorizeRoles('owner', 'admin', 'manager'),
  agentController.restoreVersion
);

module.exports = router;
