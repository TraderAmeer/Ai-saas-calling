const express = require('express');
const organizationController = require('../controllers/organization.controller');
const userController = require('../controllers/user.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');
const validate = require('../middleware/validate.middleware');
const { updateOrganizationSchema } = require('../validators/organization.validator');
const {
  createUserSchema,
  updateUserSchema,
  getUserByIdSchema,
  listUsersQuerySchema,
} = require('../validators/user.validator');
const AppError = require('../utils/AppError');

const router = express.Router();

// Require authentication for all organization routes
router.use(requireAuth);

/**
 * Organization Profile Endpoints
 */
router.get('/me', organizationController.getMyOrganization);
router.patch(
  '/me',
  authorizeRoles('owner', 'admin'),
  validate(updateOrganizationSchema),
  organizationController.updateMyOrganization
);

/**
 * Organization User Management Endpoints
 */
router.post(
  '/me/users',
  authorizeRoles('owner', 'admin'),
  validate(createUserSchema),
  userController.createOrgUser
);

router.get(
  '/me/users',
  authorizeRoles('owner', 'admin', 'manager'),
  validate(listUsersQuerySchema),
  userController.listOrgUsers
);

// Self-or-Manager check middleware for viewing individual user
const authorizeUserDetailAccess = (req, res, next) => {
  const isSelf = req.params.id === req.auth.userId.toString();
  const hasManagerRole = ['owner', 'admin', 'manager'].includes(req.auth.role);

  if (!isSelf && !hasManagerRole) {
    return next(
      new AppError('Forbidden: You can only view your own user profile', 403, 'FORBIDDEN')
    );
  }
  next();
};

router.get(
  '/me/users/:id',
  validate(getUserByIdSchema),
  authorizeUserDetailAccess,
  userController.getOrgUserById
);

router.patch(
  '/me/users/:id',
  authorizeRoles('owner', 'admin'),
  validate(updateUserSchema),
  userController.updateOrgUser
);

module.exports = router;
