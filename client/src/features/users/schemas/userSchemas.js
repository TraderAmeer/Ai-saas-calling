import { z } from 'zod';

const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/;

export const createUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name cannot exceed 100 characters'),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address'),
  password: z
    .string()
    .regex(
      passwordRegex,
      'Password must be at least 8 characters with 1 uppercase, 1 lowercase, and 1 number'
    ),
  role: z.enum(['admin', 'manager', 'agent', 'viewer'], {
    required_error: 'Please select a role',
  }),
});

export const editUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name cannot exceed 100 characters')
    .optional(),
  role: z.enum(['owner', 'admin', 'manager', 'agent', 'viewer']).optional(),
  status: z.enum(['active', 'suspended', 'pending']).optional(),
});
