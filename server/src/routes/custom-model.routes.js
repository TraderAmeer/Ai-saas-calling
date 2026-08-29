const express = require('express');
const customModelController = require('../controllers/custom-model.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');
const validate = require('../middleware/validate.middleware');
const {
  createCustomModelSchema,
  startFineTuningSchema,
} = require('../validators/custom-model.validator');

const router = express.Router();

router.use(requireAuth);

// Engine Health & Telemetry
router.get('/health', customModelController.getEngineHealth);

// Custom Models Catalog
router.get(
  '/',
  authorizeRoles('owner', 'admin', 'manager', 'agent', 'viewer'),
  customModelController.listCustomModels
);

router.post(
  '/',
  authorizeRoles('owner', 'admin'),
  validate(createCustomModelSchema),
  customModelController.createCustomModel
);

router.post(
  '/:id/assign-agent',
  authorizeRoles('owner', 'admin'),
  customModelController.assignModelToAgent
);

// LoRA Fine-Tuning Jobs
router.get(
  '/training/jobs',
  authorizeRoles('owner', 'admin', 'manager'),
  customModelController.listTrainingJobs
);

router.post(
  '/training/jobs',
  authorizeRoles('owner', 'admin'),
  validate(startFineTuningSchema),
  customModelController.startFineTuningJob
);

router.get(
  '/training/jobs/:id',
  authorizeRoles('owner', 'admin', 'manager'),
  customModelController.getTrainingJobStatus
);

router.post(
  '/training/jobs/:id/cancel',
  authorizeRoles('owner', 'admin'),
  customModelController.cancelTrainingJob
);

module.exports = router;
