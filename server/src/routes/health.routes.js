const express = require('express');
const mongoose = require('mongoose');
const { sendSuccess } = require('../utils/response');

const router = express.Router();

/**
 * @route   GET /health/live
 * @desc    Liveness probe: verifies the node process is alive and responsive
 * @access  Public
 */
router.get('/live', (req, res) => {
  return sendSuccess(
    res,
    {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    },
    'Service is alive'
  );
});

/**
 * @route   GET /health/ready
 * @desc    Readiness probe: verifies MongoDB database connectivity
 * @access  Public
 */
router.get('/ready', (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;

  if (!isDbConnected) {
    return res.status(503).json({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database connection is not ready',
        details: [
          {
            connectionState: mongoose.connection.readyState,
          },
        ],
      },
    });
  }

  return sendSuccess(
    res,
    {
      status: 'ready',
      database: 'connected',
      timestamp: new Date().toISOString(),
    },
    'Service is ready to accept traffic'
  );
});

/**
 * @route   GET /health
 * @desc    Aggregate health check
 * @access  Public
 */
router.get('/', (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;

  return res.status(isDbConnected ? 200 : 503).json({
    success: isDbConnected,
    data: {
      status: isDbConnected ? 'healthy' : 'degraded',
      database: isDbConnected ? 'connected' : 'disconnected',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    },
  });
});

module.exports = router;
