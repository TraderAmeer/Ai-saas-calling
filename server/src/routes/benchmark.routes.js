const express = require('express');
const router = express.Router();
const benchmarkController = require('../controllers/benchmark.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(requireAuth);

// List and Get
router.get('/', authorizeRoles('owner', 'admin', 'manager', 'viewer'), benchmarkController.getBenchmarkReports);
router.get('/capacity', authorizeRoles('owner', 'admin', 'manager', 'viewer'), benchmarkController.getCertifiedCapacity);
router.get('/:benchmarkId', authorizeRoles('owner', 'admin', 'manager', 'viewer'), benchmarkController.getBenchmarkById);

// Trigger Benchmark (Only Admin / Owner)
router.post('/run', authorizeRoles('owner', 'admin'), benchmarkController.runBenchmark);

module.exports = router;
