const { z } = require('zod');
const { passwordRegex } = require('./auth.validator');

const validRoles = ['owner', 'admin', 'manager', 'agent', 'viewer'];
const validStatuses = ['active', 'suspended', 'pending'];

const createUserSchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: 'Name is required' })
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name cannot exceed 100 characters'),
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .toLowerCase()
      .email('Invalid email address')
      .max(255, 'Email cannot exceed 255 characters'),
    password: z
      .string({ required_error: 'Password is required' })
      .regex(
        passwordRegex,
        'Password must be 8-128 characters and contain at least one uppercase letter, one lowercase letter, and one number'
      ),
    role: z.enum(validRoles, { errorMap: () => ({ message: 'Invalid role specified' }) }).default('agent'),
  }),
});

const updateUserSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  }),
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Name must be at least 2 characters')
        .max(100, 'Name cannot exceed 100 characters')
        .optional(),
      role: z.enum(validRoles).optional(),
      status: z.enum(validStatuses).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field (name, role, or status) must be provided to update',
    }),
});

const getUserByIdSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  }),
});

const listUsersQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    role: z.enum(validRoles).optional(),
    status: z.enum(validStatuses).optional(),
    search: z.string().trim().optional(),
  }),
});

module.exports = {
  createUserSchema,
  updateUserSchema,
  getUserByIdSchema,
  listUsersQuerySchema,
  validRoles,
  validStatuses,
};
