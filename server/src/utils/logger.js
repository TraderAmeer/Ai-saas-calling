/**
 * Structured logger with sensitive field redaction
 */

const SENSITIVE_KEYS = new Set([
  'password',
  'refreshtoken',
  'refreshtokenhash',
  'token',
  'authorization',
  'cookie',
  'secret',
  'jwt_access_secret',
  'jwt_refresh_secret'
]);

function redactSensitiveData(data) {
  if (!data || typeof data !== 'object') {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(redactSensitiveData);
  }

  const sanitized = {};
  for (const [key, value] of Object.entries(data)) {
    const lowerKey = key.toLowerCase();
    if (SENSITIVE_KEYS.has(lowerKey)) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = redactSensitiveData(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

const logger = {
  info: (message, meta = {}) => {
    const logEntry = {
      level: 'info',
      timestamp: new Date().toISOString(),
      message,
      ...redactSensitiveData(meta),
    };
    if (process.env.NODE_ENV !== 'test') {
      console.log(JSON.stringify(logEntry));
    }
  },

  warn: (message, meta = {}) => {
    const logEntry = {
      level: 'warn',
      timestamp: new Date().toISOString(),
      message,
      ...redactSensitiveData(meta),
    };
    if (process.env.NODE_ENV !== 'test') {
      console.warn(JSON.stringify(logEntry));
    }
  },

  error: (message, meta = {}) => {
    const logEntry = {
      level: 'error',
      timestamp: new Date().toISOString(),
      message,
      ...redactSensitiveData(meta),
    };
    if (process.env.NODE_ENV !== 'test') {
      console.error(JSON.stringify(logEntry));
    }
  },

  debug: (message, meta = {}) => {
    if (process.env.NODE_ENV === 'development') {
      const logEntry = {
        level: 'debug',
        timestamp: new Date().toISOString(),
        message,
        ...redactSensitiveData(meta),
      };
      console.debug(JSON.stringify(logEntry));
    }
  },
};

module.exports = logger;
