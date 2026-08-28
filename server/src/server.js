const app = require('./app');
const env = require('./config/env');
const { connectDB, closeDB } = require('./config/db');
const logger = require('./utils/logger');

let server;

const startServer = async () => {
  try {
    // 1. Establish MongoDB connection
    await connectDB();

    // 2. Start HTTP Server
    server = app.listen(env.PORT, () => {
      logger.info(`🚀 Server running in [${env.NODE_ENV}] mode on port ${env.PORT}`);
    });
  } catch (error) {
    logger.error('Fatal error during server startup:', { error: error.message });
    process.exit(1);
  }
};

/**
 * Graceful Shutdown Handler
 */
const gracefulShutdown = async (signal) => {
  logger.info(`Received ${signal}. Initiating graceful shutdown...`);

  if (server) {
    server.close(async () => {
      logger.info('HTTP server closed. Releasing database connections...');
      try {
        await closeDB();
        logger.info('Graceful shutdown completed. Exiting process.');
        process.exit(0);
      } catch (err) {
        logger.error('Error during database teardown on shutdown:', { error: err.message });
        process.exit(1);
      }
    });

    // Fallback: force shutdown after 10 seconds if connections hang
    setTimeout(() => {
      logger.error('Forced shutdown: pending connections timed out after 10s');
      process.exit(1);
    }, 10000).unref();
  } else {
    process.exit(0);
  }
};

// Process signal listeners
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('uncaughtException', (err) => {
  logger.error('UNCAUGHT EXCEPTION! Shutting down...', { error: err.message, stack: err.stack });
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason) => {
  logger.error('UNHANDLED REJECTION! Shutting down...', {
    reason: reason instanceof Error ? reason.message : reason,
  });
  gracefulShutdown('unhandledRejection');
});

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

module.exports = { startServer, gracefulShutdown };
