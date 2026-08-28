const AppError = require('../utils/AppError');

/**
 * RBAC authorization middleware
 * @param  {...string} allowedRoles Roles permitted to access the endpoint
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.auth || !req.auth.role) {
      return next(new AppError('Authentication required', 401, 'UNAUTHENTICATED'));
    }

    if (!allowedRoles.includes(req.auth.role)) {
      return next(
        new AppError(
          `Forbidden: Role '${req.auth.role}' is not authorized to access this resource`,
          403,
          'FORBIDDEN'
        )
      );
    }

    next();
  };
};

module.exports = {
  authorizeRoles,
};
