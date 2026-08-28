const { ZodError } = require('zod');
const AppError = require('../utils/AppError');

/**
 * Higher-order middleware to validate incoming request data using Zod schema
 * @param {import('zod').ZodSchema} schema
 */
const validate = (schema) => (req, res, next) => {
  try {
    const parsed = schema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (parsed.body !== undefined) req.body = parsed.body;
    if (parsed.query !== undefined) req.query = parsed.query;
    if (parsed.params !== undefined) req.params = parsed.params;

    next();
  } catch (error) {
    if (error instanceof ZodError) {
      const formattedDetails = error.errors.map((err) => ({
        field: err.path.slice(1).join('.') || err.path.join('.'),
        message: err.message,
        location: err.path[0] || 'body',
      }));

      return next(
        new AppError('Validation failed', 400, 'VALIDATION_ERROR', formattedDetails)
      );
    }
    next(error);
  }
};

module.exports = validate;
