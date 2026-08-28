const { z } = require('zod');

const e164Regex = /^\+[1-9]\d{1,14}$/;

const speedToLeadSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, 'Name is required').max(100, 'Name cannot exceed 100 characters'),
    phoneNumber: z.string().trim().min(5, 'Phone number is too short').max(25, 'Phone number is too long'),
    email: z.string().trim().email('Invalid email address').optional().nullable(),
    source: z.string().trim().max(50).optional(),
    topic: z.string().trim().max(200).optional(),
    language: z.string().trim().max(30).optional(),
    agentId: z.string().trim().optional().nullable(),
    organizationId: z.string().trim().optional().nullable(),
    metadata: z.record(z.string(), z.any()).optional(),
    idempotencyKey: z.string().trim().max(100).optional().nullable(),
    sendWhatsApp: z.boolean().optional(),
  }),
});

const listLeadsQuerySchema = z.object({
  query: z
    .object({
      status: z
        .enum(['new', 'queued', 'calling', 'connected', 'completed', 'failed', 'do_not_contact'])
        .optional(),
      search: z.string().optional(),
      source: z.string().optional(),
      page: z.coerce.number().int().positive().optional(),
      limit: z.coerce.number().int().positive().max(100).optional(),
    })
    .optional()
    .default({}),
});

const updateLeadSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Lead ID is required'),
  }),
  body: z.object({
    name: z.string().trim().min(1).max(100).optional(),
    email: z.string().trim().email().optional().nullable(),
    status: z
      .enum(['new', 'queued', 'calling', 'connected', 'completed', 'failed', 'do_not_contact'])
      .optional(),
    assignedAgentId: z.string().optional().nullable(),
    metadata: z.record(z.string(), z.any()).optional(),
  }),
});

const leadCallSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Lead ID is required'),
  }),
  body: z
    .object({
      agentId: z.string().optional().nullable(),
      fromNumberId: z.string().optional().nullable(),
      idempotencyKey: z.string().trim().max(100).optional().nullable(),
    })
    .optional()
    .default({}),
});

const leadWhatsAppSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Lead ID is required'),
  }),
  body: z
    .object({
      messageText: z.string().trim().max(1000).optional(),
      topic: z.string().trim().max(200).optional(),
      idempotencyKey: z.string().trim().max(100).optional().nullable(),
    })
    .optional()
    .default({}),
});

module.exports = {
  speedToLeadSchema,
  listLeadsQuerySchema,
  updateLeadSchema,
  leadCallSchema,
  leadWhatsAppSchema,
  e164Regex,
};
