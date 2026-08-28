const userService = require('../services/user.service');
const { sendSuccess, sendCreated } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');

const createOrgUser = asyncHandler(async (req, res) => {
  const newUser = await userService.createUser({
    organizationId: req.auth.organizationId,
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
    role: req.body.role,
    requesterRole: req.auth.role,
  });

  return sendCreated(res, newUser, 'User created successfully');
});

const listOrgUsers = asyncHandler(async (req, res) => {
  const result = await userService.listUsers({
    organizationId: req.auth.organizationId,
    page: req.query.page,
    limit: req.query.limit,
    role: req.query.role,
    status: req.query.status,
    search: req.query.search,
  });

  return sendSuccess(res, result, 'Organization users retrieved successfully');
});

const getOrgUserById = asyncHandler(async (req, res) => {
  const user = await userService.getUserById({
    organizationId: req.auth.organizationId,
    userId: req.params.id,
  });

  return sendSuccess(res, user, 'User details retrieved');
});

const updateOrgUser = asyncHandler(async (req, res) => {
  const updatedUser = await userService.updateUser({
    organizationId: req.auth.organizationId,
    userId: req.params.id,
    updateData: req.body,
    requesterId: req.auth.userId,
    requesterRole: req.auth.role,
  });

  return sendSuccess(res, updatedUser, 'User updated successfully');
});

module.exports = {
  createOrgUser,
  listOrgUsers,
  getOrgUserById,
  updateOrgUser,
};
