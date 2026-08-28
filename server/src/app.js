const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const env = require('./config/env');
const healthRoutes = require('./routes/health.routes');
const v1Routes = require('./routes/index');
const { apiLimiter } = require('./middleware/rateLimit.middleware');
const { errorHandler, notFoundHandler } = require('./middleware/error.middleware');

const app = express();

// Set trust proxy if running behind reverse proxy (load balancer, Cloudflare, etc.)
app.set('trust proxy', 1);

// 1. Security HTTP headers
app.use(helmet());

// 2. CORS configuration (disallowing origin: * with credentials)
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, or server-to-server)
      if (!origin) return callback(null, true);

      const allowedOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim());
      if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        return callback(null, true);
      }

      // Automatically allow localhost and 127.0.0.1 in non-production development environments
      if (env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }

      return callback(new Error(`Origin '${origin}' not allowed by CORS policy`), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
  })
);

// 3. Request parsing & limits
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(cookieParser());

// 4. HTTP request logging (suppressed during automated tests)
if (env.NODE_ENV !== 'test') {
  app.use(morgan(':method :url :status :res[content-length] - :response-time ms'));
}

// 5. Health check endpoints (Liveness & Readiness at root /health)
app.use('/health', healthRoutes);

// 6. General API Rate Limiting & Version 1 REST API routes
app.use('/api/v1', apiLimiter, v1Routes);

// 7. 404 Route Catch-All
app.use(notFoundHandler);

// 8. Global Centralized Error Handler
app.use(errorHandler);

module.exports = app;
