const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const env = require('../config/env');
const AppError = require('./AppError');

/**
 * Generates a SHA-256 hash of a string
 * @param {string} tokenString
 * @returns {string}
 */
const hashToken = (tokenString) => {
  return crypto.createHash('sha256').update(tokenString).digest('hex');
};

/**
 * Generates a cryptographically random token ID (jti)
 * @returns {string}
 */
const generateJti = () => {
  return crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
};

/**
 * Generates a signed Access Token
 * @param {Object} payload { userId, organizationId, role }
 * @returns {string} JWT access token
 */
const generateAccessToken = ({ userId, organizationId, role }) => {
  const jti = generateJti();
  return jwt.sign(
    {
      sub: userId.toString(),
      organizationId: organizationId.toString(),
      role,
      type: 'access',
      jti,
    },
    env.JWT_ACCESS_SECRET,
    {
      expiresIn: env.JWT_ACCESS_EXPIRATION,
    }
  );
};

/**
 * Generates a signed Refresh Token
 * @param {Object} payload { userId, jti }
 * @returns {{ token: string, jti: string, expiresAt: Date }}
 */
const generateRefreshToken = ({ userId, jti = generateJti() }) => {
  const expiresInDays = env.JWT_REFRESH_EXPIRATION_DAYS;
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);

  const token = jwt.sign(
    {
      sub: userId.toString(),
      type: 'refresh',
      jti,
    },
    env.JWT_REFRESH_SECRET,
    {
      expiresIn: `${expiresInDays}d`,
    }
  );

  return {
    token,
    jti,
    expiresAt,
  };
};

/**
 * Verifies and decodes an Access Token
 * @param {string} token
 * @returns {Object} decoded payload
 */
const verifyAccessToken = (token) => {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    if (decoded.type !== 'access') {
      throw new AppError('Invalid token type', 401, 'INVALID_TOKEN');
    }
    return decoded;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error.name === 'TokenExpiredError') {
      throw new AppError('Access token has expired', 401, 'TOKEN_EXPIRED');
    }
    if (error.name === 'JsonWebTokenError') {
      throw new AppError('Invalid access token', 401, 'INVALID_TOKEN');
    }
    throw new AppError('Authentication failed', 401, 'AUTH_FAILED');
  }
};

/**
 * Verifies and decodes a Refresh Token
 * @param {string} token
 * @returns {Object} decoded payload
 */
const verifyRefreshToken = (token) => {
  try {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);
    if (decoded.type !== 'refresh') {
      throw new AppError('Invalid token type for refresh', 401, 'INVALID_TOKEN');
    }
    return decoded;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error.name === 'TokenExpiredError') {
      throw new AppError('Refresh token has expired', 401, 'REFRESH_TOKEN_EXPIRED');
    }
    if (error.name === 'JsonWebTokenError') {
      throw new AppError('Invalid refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }
    throw new AppError('Refresh token verification failed', 401, 'AUTH_FAILED');
  }
};

/**
 * Decodes a token without verifying signature (useful for reading jti during logout when expired)
 * @param {string} token
 * @returns {Object|null}
 */
const decodeTokenUnverified = (token) => {
  try {
    return jwt.decode(token);
  } catch {
    return null;
  }
};

module.exports = {
  hashToken,
  generateJti,
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  decodeTokenUnverified,
};
