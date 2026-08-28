const bcrypt = require('bcryptjs');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const env = require('../config/env');

const ROLE_RANK = {
  owner: 5,
  admin: 4,
  manager: 3,
  agent: 2,
  viewer: 1,
};

/**
 * Creates a new user within an organization
 */
const createUser = async ({ organizationId, name, email, password, role = 'agent', requesterRole = 'owner' }) => {
  const normalizedEmail = email.toLowerCase().trim();

  // Privilege escalation check: cannot create user with role >= requester's role (unless owner)
  if (requesterRole !== 'owner' && ROLE_RANK[role] >= ROLE_RANK[requesterRole]) {
    throw new AppError(
      `Forbidden: You cannot create a user with role '${role}' (must be lower than your role '${requesterRole}')`,
      403,
      'FORBIDDEN_ROLE_ESCALATION'
    );
  }

  // Check email collision in this organization
  const existingUser = await User.findOne({ organizationId, email: normalizedEmail });
  if (existingUser) {
    throw new AppError('A user with this email already exists in this organization', 409, 'DUPLICATE_RESOURCE');
  }

  const hashedPassword = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);

  const user = await User.create({
    organizationId,
    name,
    email: normalizedEmail,
    password: hashedPassword,
    role,
    status: 'active',
  });

  return user.toSafeObject();
};

/**
 * Lists users in the organization with pagination and optional filters
 */
const listUsers = async ({ organizationId, page = 1, limit = 20, role, status, search }) => {
  const query = { organizationId };

  if (role) query.role = role;
  if (status) query.status = status;
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(query),
  ]);

  return {
    users: users.map((u) => u.toSafeObject()),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

/**
 * Gets a user by ID within the organization
 */
const getUserById = async ({ organizationId, userId }) => {
  const user = await User.findOne({ _id: userId, organizationId });
  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }
  return user.toSafeObject();
};

/**
 * Updates a user within the organization with RBAC, anti-escalation, and last-owner protection
 */
const updateUser = async ({ organizationId, userId, updateData, requesterId, requesterRole }) => {
  const user = await User.findOne({ _id: userId, organizationId }).select('+password');
  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  const isSelf = user._id.toString() === requesterId.toString();

  // Self-modification guards: cannot modify own role or status
  if (isSelf && updateData.role && updateData.role !== user.role) {
    throw new AppError('Forbidden: You cannot modify your own role', 403, 'FORBIDDEN_SELF_ROLE_CHANGE');
  }
  if (isSelf && updateData.status && updateData.status !== user.status) {
    throw new AppError('Forbidden: You cannot modify your own status', 403, 'FORBIDDEN_SELF_STATUS_CHANGE');
  }

  // Privilege rules if requester is not an owner
  if (requesterRole !== 'owner') {
    // Cannot edit anyone with equal or higher rank
    if (ROLE_RANK[user.role] >= ROLE_RANK[requesterRole]) {
      throw new AppError('Forbidden: You cannot modify users with equal or higher roles', 403, 'FORBIDDEN_PRIVILEGE_VIOLATION');
    }
    // Cannot assign a role equal to or higher than requester's role
    if (updateData.role && ROLE_RANK[updateData.role] >= ROLE_RANK[requesterRole]) {
      throw new AppError(
        `Forbidden: You cannot assign role '${updateData.role}' (must be lower than '${requesterRole}')`,
        403,
        'FORBIDDEN_ROLE_ESCALATION'
      );
    }
  }

  // Last-Owner Protection
  const isDemotingOrDeactivatingOwner =
    user.role === 'owner' &&
    ((updateData.role && updateData.role !== 'owner') ||
      (updateData.status && updateData.status !== 'active'));

  if (isDemotingOrDeactivatingOwner) {
    const activeOwnerCount = await User.countDocuments({
      organizationId,
      role: 'owner',
      status: 'active',
    });

    if (activeOwnerCount <= 1) {
      throw new AppError(
        'Cannot demote or deactivate the last active owner of the organization',
        400,
        'LAST_OWNER_PROTECTION'
      );
    }
  }

  // Apply updates
  if (updateData.name) user.name = updateData.name;
  if (updateData.role) user.role = updateData.role;
  if (updateData.status) user.status = updateData.status;

  await user.save();
  return user.toSafeObject();
};

module.exports = {
  createUser,
  listUsers,
  getUserById,
  updateUser,
  ROLE_RANK,
};
