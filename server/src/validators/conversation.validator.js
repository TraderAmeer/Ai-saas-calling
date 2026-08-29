const { z } = require('zod');

// Schema for starting a session
const createSessionSchema = z.object({
  body: z.object({
    agentId: z.string().min(1, 'Agent ID is required'),
    channel: z.enum(['web_chat', 'api_test', 'voice_playground', 'telephony_future']).optional(),
    contextVariables: z.record(z.string(), z.any()).optional(),
  }),
});

// Schema for submitting a conversation message turn
const submitMessageSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Session ID is required'),
  }),
  body: z.object({
    message: z.string().trim().min(1, 'Message cannot be empty').max(10000, 'Message cannot exceed 10000 characters'),
    idempotencyKey: z.string().trim().max(100).optional().nullable(),
  }),
});

// Schema for listing sessions
const listSessionsSchema = z.object({
  query: z.object({
    agentId: z.string().optional(),
    status: z.enum(['active', 'completed', 'interrupted', 'failed']).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
  }),
});

// Schema for retrieving session history
const getSessionHistorySchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Session ID is required'),
  }),
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
  }),
});

module.exports = {
  createSessionSchema,
  submitMessageSchema,
  listSessionsSchema,
  getSessionHistorySchema,
};
