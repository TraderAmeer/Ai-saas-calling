const { z } = require('zod');

const createCustomModelSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    description: z.string().trim().max(500).optional(),
    logicalAlias: z.enum(['vocalis-7b-instruct', 'vocalis-3b-fast', 'vocalis-1.5b-edge']),
    baseModel: z.string().optional(),
    modelVersion: z.string().trim().min(1, 'Model version is required'),
    contextWindow: z.number().int().min(1024).max(131072).optional(),
    quantization: z.enum(['fp16', 'int8', 'int4', 'fp32']).optional(),
  }),
});

const datasetItemSchema = z.union([
  z.object({
    messages: z
      .array(
        z.object({
          role: z.enum(['system', 'user', 'assistant']),
          content: z.string().min(1, 'Message content cannot be empty'),
        })
      )
      .min(2, 'Each example must have at least 2 messages'),
  }),
  z.object({
    instruction: z.string().min(1, 'Instruction cannot be empty'),
    input: z.string().optional(),
    output: z.string().min(1, 'Output cannot be empty'),
  }),
  z.object({
    prompt: z.string().min(1, 'Prompt cannot be empty'),
    completion: z.string().min(1, 'Completion cannot be empty'),
  }),
]);

const startFineTuningSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    baseModelAlias: z.enum(['vocalis-7b-instruct', 'vocalis-3b-fast', 'vocalis-1.5b-edge']).default('vocalis-7b-instruct'),
    dataset: z
      .array(datasetItemSchema)
      .min(2, 'Dataset must have at least 2 conversational examples')
      .max(50000, 'Dataset cannot exceed 50,000 examples'),
    hyperparameters: z
      .object({
        epochs: z.number().int().min(1).max(20).optional(),
        learningRate: z.number().positive().max(0.1).optional(),
        loraR: z.number().int().min(4).max(128).optional(),
        loraAlpha: z.number().int().min(8).max(256).optional(),
        loraDropout: z.number().min(0.0).max(0.5).optional(),
        batchSize: z.number().int().min(1).max(64).optional(),
      })
      .optional(),
  }),
});

module.exports = {
  createCustomModelSchema,
  startFineTuningSchema,
};
