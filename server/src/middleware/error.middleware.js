const logger = require('../utils/logger');
const AppError = require('../utils/AppError');

/**
 * Global Error Handling Middleware
 */
const errorHandler = (err, req, res, next) => {
  let error = err;

  // Handle Mongoose CastError (e.g., invalid ObjectId)
  if (err.name === 'CastError') {
    const message = `Invalid ${err.path}: ${err.value}`;
    error = new AppError(message, 400, 'INVALID_INPUT');
  }

  // Handle Mongoose duplicate key error (code 11000)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    const value = err.keyValue ? err.keyValue[field] : '';
    const message = `Duplicate value '${value}' entered for ${field}. Please use another value.`;
    error = new AppError(message, 409, 'DUPLICATE_RESOURCE', [
      { field, message: `The ${field} '${value}' is already taken.` },
    ]);
  }

  // Handle Mongoose ValidationError
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((el) => ({
      field: el.path,
      message: el.message,
    }));
    error = new AppError('Database validation error', 400, 'VALIDATION_ERROR', details);
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    error = new AppError('Invalid authentication token', 401, 'INVALID_TOKEN');
  }
  if (err.name === 'TokenExpiredError') {
    error = new AppError('Authentication token has expired', 401, 'TOKEN_EXPIRED');
  }

  // Set defaults for unhandled errors
  const statusCode = error.statusCode || 500;
  const errorCode = error.errorCode || 'INTERNAL_ERROR';
  const message = error.isOperational ? error.message : 'An unexpected server error occurred';
  const details = error.details || [];

  // Log error with context
  if (statusCode >= 500) {
    logger.error(`[Server Error] ${err.message}`, {
      stack: err.stack,
      url: req.originalUrl,
      method: req.method,
      ip: req.ip,
      statusCode,
      errorCode,
    });
  } else {
    logger.warn(`[Client Error] ${message}`, {
      url: req.originalUrl,
      method: req.method,
      statusCode,
      errorCode,
    });
  }

  return res.status(statusCode).json({
    success: false,
    error: {
      code: errorCode,
      message,
      details,
    },
  });
};

/**
 * 404 Route Not Found Middleware
 */
const notFoundHandler = (req, res, next) => {
  next(new AppError(`Endpoint '${req.method} ${req.originalUrl}' not found`, 404, 'NOT_FOUND'));
};

module.exports = {
  errorHandler,
  notFoundHandler,
};
