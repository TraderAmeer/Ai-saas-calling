const { z } = require('zod');

// SSRF Guard for Webhook/Tool URLs
const isSafeUrl = (urlStr) => {
  if (!urlStr) return true;
  if (urlStr.startsWith('mock://')) return true;
  try {
    const parsed = new URL(urlStr);
    // Enforce HTTPS or HTTP
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();

    // Loopbacks & Localhosts
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal')
    ) {
      return false;
    }

    // Cloud Metadata & Link-Local IP (169.254.0.0/16)
    if (hostname.startsWith('169.254.')) {
      return false;
    }

    // Private IPv4 Ranges (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16)
    if (hostname.startsWith('10.') || hostname.startsWith('192.168.')) {
      return false;
    }
    const ipMatch = hostname.match(/^172\.(\d+)\./);
    if (ipMatch) {
      const secondOctet = parseInt(ipMatch[1], 10);
      if (secondOctet >= 16 && secondOctet <= 31) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
};

// IANA Timezone validation
const isValidTimezone = (tz) => {
  if (!tz) return true;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

// E.164 Phone Regex
const e164Regex = /^\+[1-9]\d{1,14}$/;

// Schedule item schema
const scheduleDaySchema = z.object({
  enabled: z.boolean().default(true),
  start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Must be valid HH:mm time'),
  end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Must be valid HH:mm time'),
}).refine((data) => !data.enabled || data.start < data.end, {
  message: 'Start time must be earlier than end time',
});

// Tool schema
const toolSchema = z.object({
  toolId: z.string().min(1, 'Tool ID is required'),
  name: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/, 'Tool name must be alphanumeric with underscores/dashes (max 64 chars)'),
  description: z.string().min(5, 'Tool description must be at least 5 characters').max(1000),
  endpointUrl: z
    .string()
    .refine((url) => !url || isSafeUrl(url), {
      message: 'Invalid or restricted endpoint URL (SSRF protection blocks local/private addresses)',
    })
    .optional()
    .or(z.literal('')),
  method: z.enum(['GET', 'POST', 'PUT']).default('POST'),
  parametersSchema: z.record(z.any()).default({}),
  enabled: z.boolean().default(true),
});

const draftConfigurationSchema = z.object({
  identity: z.object({
    role: z.string().max(100).optional(),
    companyName: z.string().max(100).optional(),
    greeting: z.string().max(1000).optional(),
    fallbackGreeting: z.string().max(1000).optional(),
  }).optional(),
  personality: z.object({
    tone: z.enum(['friendly', 'professional', 'empathetic', 'formal', 'casual', 'energetic']).optional(),
    formality: z.number().min(0).max(100).optional(),
    empathy: z.number().min(0).max(100).optional(),
    verbosity: z.number().min(0).max(100).optional(),
  }).optional(),
  instructions: z.object({
    systemPrompt: z.string().max(10000).optional(),
    guardrails: z.array(z.string().max(500)).optional(),
    forbiddenTopics: z.array(z.string().max(200)).optional(),
    endCallPhrases: z.array(z.string().max(200)).optional(),
    fallbackBehavior: z.string().max(1000).optional(),
  }).optional(),
  conversation: z.object({
    greetingMode: z.enum(['agent_speaks_first', 'wait_for_user']).optional(),
    interruptionSensitivity: z.enum(['low', 'medium', 'high']).optional(),
    silenceTimeoutSeconds: z.number().min(2).max(20).optional(),
    maxDurationMinutes: z.number().min(1).max(60).optional(),
    backgroundNoiseSuppression: z.boolean().optional(),
  }).optional(),
  language: z.object({
    primary: z.string().max(20).optional(),
    supported: z.array(z.string().max(20)).optional(),
  }).optional(),
  voice: z.object({
    voiceId: z.string().min(1).max(100).optional(),
    provider: z.string().max(50).optional(),
    language: z.string().max(20).optional(),
    gender: z.enum(['female', 'male', 'neutral', 'unspecified']).optional(),
    speed: z.number().min(0.5).max(2.0).optional(),
    pitch: z.number().min(-20).max(20).optional(),
    providerSettings: z.record(z.any()).optional(),
  }).optional(),
  businessRules: z.object({
    timezone: z.string().refine(isValidTimezone, { message: 'Invalid IANA timezone identifier' }).optional(),
    businessHoursOnly: z.boolean().optional(),
    schedule: z.object({
      monday: scheduleDaySchema.optional(),
      tuesday: scheduleDaySchema.optional(),
      wednesday: scheduleDaySchema.optional(),
      thursday: scheduleDaySchema.optional(),
      friday: scheduleDaySchema.optional(),
      saturday: scheduleDaySchema.optional(),
      sunday: scheduleDaySchema.optional(),
    }).optional(),
    afterHoursMessage: z.string().max(1000).optional(),
  }).optional(),
  transferRules: z.object({
    enabled: z.boolean().optional(),
    transferPhoneNumber: z.string().refine((val) => !val || e164Regex.test(val), {
      message: 'Transfer phone number must be in valid E.164 international format (e.g. +1234567890)',
    }).optional().or(z.literal('')),
    transferType: z.enum(['cold', 'warm']).optional(),
    triggerPhrases: z.array(z.string().max(200)).optional(),
    handoffMessage: z.string().max(1000).optional(),
  }).optional(),
  tools: z.array(toolSchema).optional(),
  knowledgeBaseIds: z.array(z.string()).optional(),
});

// Create Agent Validator
const createAgentSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name cannot exceed 100 characters'),
    description: z.string().trim().max(500, 'Description cannot exceed 500 characters').optional(),
    avatar: z.string().trim().max(50).optional(),
    draftConfiguration: draftConfigurationSchema.optional(),
  }),
});

// Update Agent Draft Validator
const updateAgentSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name cannot exceed 100 characters').optional(),
    description: z.string().trim().max(500, 'Description cannot exceed 500 characters').optional(),
    avatar: z.string().trim().max(50).optional(),
    draftConfiguration: draftConfigurationSchema.optional(),
  }),
});

// Strict Publish Validator
const publishAgentSchema = z.object({
  body: z.object({
    changeNote: z.string().trim().max(500, 'Change note cannot exceed 500 characters').optional(),
  }).optional(),
});

// List Agents Query Validator
const listAgentsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(10),
    status: z.enum(['draft', 'published', 'archived']).optional(),
    search: z.string().trim().optional(),
  }).optional(),
});

module.exports = {
  createAgentSchema,
  updateAgentSchema,
  publishAgentSchema,
  listAgentsQuerySchema,
  isSafeUrl,
  isValidTimezone,
};
