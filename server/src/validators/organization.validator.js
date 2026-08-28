const { z } = require('zod');

const updateOrganizationSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(100, 'Organization name cannot exceed 100 characters')
      .optional(),
  }),
});

module.exports = {
  updateOrganizationSchema,
};

