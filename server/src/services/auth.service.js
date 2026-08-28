const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Organization = require('../models/Organization');
const Session = require('../models/Session');
const { createOrganizationWithUniqueSlug } = require('./organization.service');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  decodeTokenUnverified,
  hashToken,
} = require('../utils/tokens');
const AppError = require('../utils/AppError');
const env = require('../config/env');
const logger = require('../utils/logger');

/**
 * Registers a new organization and initial owner user
 */
const register = async ({ name, email, password, organizationName, userAgent = 'Unknown', ip = 'Unknown' }) => {
  const normalizedEmail = email.toLowerCase().trim();

  // 1. Create organization with race-condition-safe slug generation
  const organization = await createOrganizationWithUniqueSlug(organizationName);

  // 2. Hash password
  const hashedPassword = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);

  // 3. Create owner user
  let user;
  try {
    user = await User.create({
      organizationId: organization._id,
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role: 'owner',
      status: 'active',
    });
  } catch (error) {
    // If user creation fails, clean up the orphaned organization
    await Organization.findByIdAndDelete(organization._id).catch(() => {});
    throw error;
  }

  // 4. Generate tokens & create session
  const accessToken = generateAccessToken({
    userId: user._id,
    organizationId: organization._id,
    role: user.role,
  });

  const { token: refreshToken, jti, expiresAt } = generateRefreshToken({ userId: user._id });
  const refreshTokenHash = hashToken(refreshToken);

  await Session.create({
    userId: user._id,
    organizationId: organization._id,
    refreshTokenHash,
    jti,
    userAgent,
    ip,
    expiresAt,
  });

  logger.info('Organization and owner registered successfully', {
    organizationId: organization._id,
    userId: user._id,
    email: normalizedEmail,
  });

  return {
    user: user.toSafeObject(),
    organization: organization.toSafeObject(),
    accessToken,
    refreshToken,
    expiresAt,
  };
};

/**
 * Authenticates user with email and password
 */
const login = async ({ email, password, userAgent = 'Unknown', ip = 'Unknown' }) => {
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (user.status !== 'active') {
    throw new AppError('User account is suspended or inactive', 403, 'USER_SUSPENDED');
  }

  const organization = await Organization.findById(user.organizationId);
  if (!organization) {
    throw new AppError('Organization not found', 401, 'UNAUTHENTICATED');
  }

  if (organization.status !== 'active') {
    throw new AppError('Organization is currently suspended or inactive', 403, 'ORGANIZATION_SUSPENDED');
  }

  const accessToken = generateAccessToken({
    userId: user._id,
    organizationId: organization._id,
    role: user.role,
  });

  const { token: refreshToken, jti, expiresAt } = generateRefreshToken({ userId: user._id });
  const refreshTokenHash = hashToken(refreshToken);

  await Session.create({
    userId: user._id,
    organizationId: organization._id,
    refreshTokenHash,
    jti,
    userAgent,
    ip,
    expiresAt,
  });

  logger.info('User logged in successfully', {
    organizationId: organization._id,
    userId: user._id,
    email: normalizedEmail,
  });

  return {
    user: user.toSafeObject(),
    organization: organization.toSafeObject(),
    accessToken,
    refreshToken,
    expiresAt,
  };
};

/**
 * Rotates refresh token, issues new access token, and detects replay attacks
 */
const refreshToken = async ({ token, userAgent = 'Unknown', ip = 'Unknown' }) => {
  if (!token) {
    throw new AppError('Refresh token is required', 401, 'UNAUTHENTICATED');
  }

  // 1. Verify token signature & decode payload
  const decoded = verifyRefreshToken(token);
  const incomingHash = hashToken(token);

  // 2. Find matching session by jti
  const session = await Session.findOne({ jti: decoded.jti });

  // REPLAY ATTACK DETECTION
  if (!session || session.revokedAt !== null) {
    if (session && session.revokedAt !== null) {
      // Token reuse detected! Invalidate ALL active sessions for this user for security
      logger.warn('Refresh token replay detected! Revoking all sessions for user', {
        userId: decoded.sub,
        jti: decoded.jti,
      });
      await Session.updateMany({ userId: decoded.sub, revokedAt: null }, { revokedAt: new Date() });
    }
    throw new AppError('Invalid or expired refresh token. Please log in again.', 401, 'INVALID_REFRESH_TOKEN');
  }

  // 3. Verify hash match
  if (session.refreshTokenHash !== incomingHash) {
    session.revokedAt = new Date();
    await session.save();
    throw new AppError('Invalid refresh token hash. Please log in again.', 401, 'INVALID_REFRESH_TOKEN');
  }

  // 4. Verify user and organization status
  const user = await User.findById(session.userId);
  if (!user || user.status !== 'active') {
    session.revokedAt = new Date();
    await session.save();
    throw new AppError('User account is inactive or no longer exists', 403, 'USER_SUSPENDED');
  }

  const organization = await Organization.findById(session.organizationId);
  if (!organization || organization.status !== 'active') {
    session.revokedAt = new Date();
    await session.save();
    throw new AppError('Organization is currently suspended or inactive', 403, 'ORGANIZATION_SUSPENDED');
  }

  // 5. Invalidate old session (token rotation)
  session.revokedAt = new Date();
  await session.save();

  // 6. Issue new tokens and new session
  const newAccessToken = generateAccessToken({
    userId: user._id,
    organizationId: organization._id,
    role: user.role,
  });

  const { token: newRefreshToken, jti: newJti, expiresAt: newExpiresAt } = generateRefreshToken({ userId: user._id });
  const newRefreshTokenHash = hashToken(newRefreshToken);

  await Session.create({
    userId: user._id,
    organizationId: organization._id,
    refreshTokenHash: newRefreshTokenHash,
    jti: newJti,
    userAgent,
    ip,
    expiresAt: newExpiresAt,
  });

  return {
    user: user.toSafeObject(),
    organization: organization.toSafeObject(),
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    expiresAt: newExpiresAt,
  };
};

/**
 * Revokes refresh session even if access token is missing or expired
 */
const logout = async ({ token, userId }) => {
  if (token) {
    const decoded = decodeTokenUnverified(token);
    if (decoded && decoded.jti) {
      await Session.updateOne({ jti: decoded.jti, revokedAt: null }, { revokedAt: new Date() });
    }
  }

  if (userId) {
    // Also revoke active sessions for this user if identified
    await Session.updateMany({ userId, revokedAt: null }, { revokedAt: new Date() });
  }

  return { success: true };
};

module.exports = {
  register,
  login,
  refreshToken,
  logout,
};
