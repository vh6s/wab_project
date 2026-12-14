import { z } from 'zod';

export const createPluginSchema = z.object({
  name: z
    .string()
    .min(3, 'Plugin name must be at least 3 characters long.')
    .max(100, 'Plugin name cannot exceed 100 characters.'),
  description: z.string().max(1000, 'Description cannot exceed 1000 characters.').optional(),
  version: z
    .string()
    .regex(/^\d+\.\d+\.\d+$/, 'Version must follow semantic versioning format (e.g. 1.0.0).')
    .optional()
    .default('1.0.0'),
  gameId: z.string().uuid('Please select a valid board game ID.'),
  uiSchema: z.record(z.string(), z.unknown(), {
    message: 'uiSchema must be a valid object containing the plugin HTML code.',
  }),
  defaultState: z.record(z.string(), z.unknown()).optional(),
});

export const reviewPluginSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  rejectionReason: z.string().max(500, 'Rejection reason cannot exceed 500 characters.').optional(),
}).refine(
  (data) => {
    if (data.status === 'REJECTED' && (!data.rejectionReason || data.rejectionReason.trim() === '')) {
      return false;
    }
    return true;
  },
  {
    message: 'A rejection reason is required when rejecting a plugin.',
    path: ['rejectionReason'],
  }
);

export const adminUpdatePluginSchema = z.object({
  name: z
    .string()
    .min(3, 'Plugin name must be at least 3 characters long.')
    .max(100, 'Plugin name cannot exceed 100 characters.')
    .optional(),
  description: z.string().max(1000, 'Description cannot exceed 1000 characters.').optional(),
  version: z
    .string()
    .regex(/^\d+\.\d+\.\d+$/, 'Version must follow semantic versioning format (e.g. 1.0.0).')
    .optional(),
  uiSchema: z.record(z.string(), z.unknown(), {
    message: 'uiSchema must be a valid object containing the plugin HTML code.',
  }).optional(),
  defaultState: z.record(z.string(), z.unknown()).optional(),
});

export const listPluginsPaginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

export type CreatePluginInput = z.infer<typeof createPluginSchema>;
export type ReviewPluginInput = z.infer<typeof reviewPluginSchema>;
export type AdminUpdatePluginInput = z.infer<typeof adminUpdatePluginSchema>;
export type ListPluginsPaginationInput = z.infer<typeof listPluginsPaginationSchema>;

