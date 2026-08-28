const { z } = require('zod');

// 1. Create Knowledge Base Validator
const createKnowledgeBaseSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Knowledge base name must be at least 2 characters')
      .max(100, 'Knowledge base name cannot exceed 100 characters'),
    description: z.string().trim().max(500, 'Description cannot exceed 500 characters').optional(),
    configuration: z
      .object({
        chunkSize: z.number().min(100).max(2000).optional(),
        chunkOverlap: z.number().min(0).max(500).optional(),
        topK: z.number().min(1).max(20).optional(),
        similarityThreshold: z.number().min(0.0).max(1.0).optional(),
      })
      .optional(),
    embeddingProfile: z
      .object({
        profileId: z.string().min(1).max(50).optional(),
        provider: z.enum(['default', 'openai', 'voyage', 'cohere', 'local']).optional(),
        model: z.string().min(1).max(100).optional(),
        dimensions: z.number().int().positive().optional(),
        version: z.number().int().positive().optional(),
      })
      .optional(),
  }),
});

// 2. Update Knowledge Base Validator
const updateKnowledgeBaseSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Knowledge base name must be at least 2 characters')
      .max(100, 'Knowledge base name cannot exceed 100 characters')
      .optional(),
    description: z.string().trim().max(500, 'Description cannot exceed 500 characters').optional(),
    configuration: z
      .object({
        chunkSize: z.number().min(100).max(2000).optional(),
        chunkOverlap: z.number().min(0).max(500).optional(),
        topK: z.number().min(1).max(20).optional(),
        similarityThreshold: z.number().min(0.0).max(1.0).optional(),
      })
      .optional(),
  }),
});

// 3. Raw Text Ingestion Validator
const ingestRawTextSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2, 'Title must be at least 2 characters').max(200),
    content: z.string().trim().min(5, 'Content must be at least 5 characters').max(500000),
    sourceType: z.enum(['raw_text', 'markdown', 'txt']).default('raw_text'),
  }),
});

// 4. Semantic Search Query Validator
const queryKnowledgeBaseSchema = z.object({
  body: z.object({
    query: z
      .string()
      .trim()
      .min(2, 'Search query must be at least 2 characters')
      .max(500, 'Search query cannot exceed 500 characters'),
    topK: z.number().int().min(1).max(20).optional(),
    threshold: z.number().min(0.0).max(1.0).optional(),
  }),
});

// 5. Query List Validators
const listKnowledgeBasesQuerySchema = z.object({
  query: z
    .object({
      page: z.coerce.number().int().positive().default(1),
      limit: z.coerce.number().int().positive().max(100).default(10),
      search: z.string().trim().optional(),
    })
    .optional(),
});

const listDocumentsQuerySchema = z.object({
  query: z
    .object({
      page: z.coerce.number().int().positive().default(1),
      limit: z.coerce.number().int().positive().max(100).default(10),
      status: z.enum(['pending', 'extracting', 'chunking', 'embedding', 'indexed', 'failed']).optional(),
    })
    .optional(),
});

module.exports = {
  createKnowledgeBaseSchema,
  updateKnowledgeBaseSchema,
  ingestRawTextSchema,
  queryKnowledgeBaseSchema,
  listKnowledgeBasesQuerySchema,
  listDocumentsQuerySchema,
};
