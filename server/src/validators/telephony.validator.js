const { z } = require('zod');

const e164Regex = /^\+[1-9]\d{1,14}$/;

const provisionNumberSchema = z.object({
  body: z.object({
    phoneNumber: z.string().trim().regex(e164Regex, 'Phone number must be in E.164 format (e.g. +12025550199)'),
    countryCode: z.string().trim().length(2).optional(),
    assignedAgentId: z.string().optional().nullable(),
    configuration: z
      .object({
        recordCalls: z.boolean().optional(),
        whisperMessage: z.string().max(500).optional(),
        fallbackNumber: z.string().optional().nullable(),
      })
      .optional(),
  }),
});

const updateNumberSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Phone number ID is required'),
  }),
  body: z.object({
    assignedAgentId: z.string().optional().nullable(),
    configuration: z
      .object({
        recordCalls: z.boolean().optional(),
        whisperMessage: z.string().max(500).optional(),
        fallbackNumber: z.string().optional().nullable(),
      })
      .optional(),
    status: z.enum(['available', 'assigned', 'suspended']).optional(),
  }),
});

const initiateCallSchema = z.object({
  body: z.object({
    agentId: z.string().min(1, 'Agent ID is required'),
    fromNumberId: z.string().min(1, 'Originating Phone Number ID is required'),
    toNumber: z.string().trim().regex(e164Regex, 'Destination number must be in E.164 format (e.g. +12025550199)'),
    contextVariables: z.record(z.string(), z.any()).optional(),
    idempotencyKey: z.string().trim().max(100).optional().nullable(),
  }),
});

const listCallsQuerySchema = z.object({
  query: z.object({
    agentId: z.string().optional(),
    status: z.enum(['initiating', 'ringing', 'answered', 'connecting_media', 'active', 'transferring', 'completed', 'failed', 'cancelled']).optional(),
    direction: z.enum(['inbound', 'outbound']).optional(),
    search: z.string().optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
  }),
});

const listNumbersQuerySchema = z.object({
  query: z.object({
    status: z.enum(['available', 'assigned', 'suspended', 'released']).optional(),
    search: z.string().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
  }),
});

const analyticsQuerySchema = z.object({
  query: z.object({
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  }),
});

module.exports = {
  provisionNumberSchema,
  updateNumberSchema,
  initiateCallSchema,
  listCallsQuerySchema,
  listNumbersQuerySchema,
  analyticsQuerySchema,
};
