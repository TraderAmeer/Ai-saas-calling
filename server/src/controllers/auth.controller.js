const authService = require('../services/auth.service');
const { sendSuccess, sendCreated } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');
const env = require('../config/env');

const getCookieOptions = () => {
  const isProduction = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/api/v1/auth',
    maxAge: env.JWT_REFRESH_EXPIRATION_DAYS * 24 * 60 * 60 * 1000,
  };
};

const register = asyncHandler(async (req, res) => {
  const userAgent = req.headers['user-agent'] || 'Unknown';
  const ip = req.ip || req.connection.remoteAddress || 'Unknown';

  const result = await authService.register({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
    organizationName: req.body.organizationName,
    userAgent,
    ip,
  });

  // Set secure HTTP-only refresh token cookie
  res.cookie('refreshToken', result.refreshToken, getCookieOptions());

  return sendCreated(
    res,
    {
      accessToken: result.accessToken,
      user: result.user,
      organization: result.organization,
      expiresAt: result.expiresAt,
    },
    'Organization and owner registered successfully'
  );
});

const login = asyncHandler(async (req, res) => {
  const userAgent = req.headers['user-agent'] || 'Unknown';
  const ip = req.ip || req.connection.remoteAddress || 'Unknown';

  const result = await authService.login({
    email: req.body.email,
    password: req.body.password,
    userAgent,
    ip,
  });

  // Set secure HTTP-only refresh token cookie
  res.cookie('refreshToken', result.refreshToken, getCookieOptions());

  return sendSuccess(
    res,
    {
      accessToken: result.accessToken,
      user: result.user,
      organization: result.organization,
      expiresAt: result.expiresAt,
    },
    'Login successful'
  );
});

const refresh = asyncHandler(async (req, res) => {
  // Support HTTP-only cookie first, fallback to request body for non-browser/API test clients
  const token = req.cookies.refreshToken || req.body?.refreshToken;
  const userAgent = req.headers['user-agent'] || 'Unknown';
  const ip = req.ip || req.connection.remoteAddress || 'Unknown';

  const result = await authService.refreshToken({
    token,
    userAgent,
    ip,
  });

  // Set new rotated refresh token in HTTP-only cookie
  res.cookie('refreshToken', result.refreshToken, getCookieOptions());

  return sendSuccess(
    res,
    {
      accessToken: result.accessToken,
      user: result.user,
      organization: result.organization,
      expiresAt: result.expiresAt,
    },
    'Token refreshed successfully'
  );
});

const logout = asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken || req.body?.refreshToken;
  const userId = req.auth ? req.auth.userId : null;

  await authService.logout({ token, userId });

  // Clear refresh token cookie with matching path options
  res.clearCookie('refreshToken', {
    ...getCookieOptions(),
    maxAge: undefined,
  });

  return sendSuccess(res, null, 'Logged out successfully');
});

const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(
    res,
    {
      user: req.auth.user.toSafeObject ? req.auth.user.toSafeObject() : req.auth.user,
      organization: req.auth.organization.toSafeObject
        ? req.auth.organization.toSafeObject()
        : req.auth.organization,
    },
    'Current user profile retrieved'
  );
});

module.exports = {
  register,
  login,
  refresh,
  logout,
  getMe,
  getCookieOptions,
};
