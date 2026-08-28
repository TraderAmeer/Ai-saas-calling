const { verifyAccessToken } = require('../utils/tokens');
const AppError = require('../utils/AppError');
const User = require('../models/User');
const Organization = require('../models/Organization');

/**
 * Authentication middleware that verifies JWT access token and active user/organization state
 */
const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication token is required', 401, 'UNAUTHENTICATED');
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      throw new AppError('Authentication token is required', 401, 'UNAUTHENTICATED');
    }

    // Verify JWT signature and token type
    const decoded = verifyAccessToken(token);

    // Verify user in DB to confirm live status and current role
    const user = await User.findById(decoded.sub);
    if (!user) {
      throw new AppError('User belonging to this token no longer exists', 401, 'UNAUTHENTICATED');
    }

    if (user.status !== 'active') {
      throw new AppError('User account is suspended or inactive', 403, 'USER_SUSPENDED');
    }

    // Verify organization in DB to confirm live status
    const organization = await Organization.findById(user.organizationId);
    if (!organization) {
      throw new AppError('Organization not found', 401, 'UNAUTHENTICATED');
    }

    if (organization.status !== 'active') {
      throw new AppError('Organization is currently suspended or inactive', 403, 'ORGANIZATION_SUSPENDED');
    }

    // Attach authenticated context strictly derived from verified token/DB
    req.auth = {
      userId: user._id,
      organizationId: organization._id,
      role: user.role,
      user,
      organization,
    };

    next();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  requireAuth,
};
