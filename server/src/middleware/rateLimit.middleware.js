const rateLimit = require('express-rate-limit');

const isTestEnv = process.env.NODE_ENV === 'test';
const isDevEnv = process.env.NODE_ENV === 'development' || !process.env.NODE_ENV;

const rateLimitHandler = (req, res) => {
  return res.status(429).json({
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this IP. Please try again later.',
      details: [],
    },
  });
};

// General API rate limiter: 5000 in dev, 100 in prod per 15 min
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTestEnv ? 10000 : (isDevEnv ? 5000 : 100),
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  skip: () => isTestEnv,
});

// Auth rate limiter: 500 in dev, 15 in prod per 15 min
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTestEnv ? 10000 : (isDevEnv ? 500 : 15),
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  skip: () => isTestEnv,
});

// Speed-to-Lead public endpoint rate limiter: 60 per minute per IP
const speedToLeadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTestEnv ? 10000 : (isDevEnv ? 300 : 60),
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  skip: () => isTestEnv,
});

module.exports = {
  apiLimiter,
  authLimiter,
  speedToLeadLimiter,
};

