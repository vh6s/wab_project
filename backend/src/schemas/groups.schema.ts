import { z } from 'zod';

const groupNameSchema = z
  .string()
  .trim()
  .min(3, 'Group name must be at least 3 characters long.')
  .max(80, 'Group name cannot exceed 80 characters.');

const groupDescriptionSchema = z
  .string()
  .trim()
  .max(2000, 'Description cannot exceed 2000 characters.')
  .nullable()
  .optional();

const groupPasscodeSchema = z
  .string()
  .min(6, 'Passcode must be at least 6 characters long.')
  .max(128, 'Passcode cannot exceed 128 characters.');

export const createGroupSchema = z
  .object({
    name: groupNameSchema,
    description: groupDescriptionSchema,
    visibility: z.enum(['PUBLIC', 'PRIVATE']).default('PUBLIC'),
    passcode: groupPasscodeSchema.optional(),
  })
  .superRefine((data, context) => {
    if (data.visibility === 'PRIVATE' && !data.passcode) {
      context.addIssue({
        code: 'custom',
        path: ['passcode'],
        message: 'A passcode is required for private groups.',
      });
    }

    if (data.visibility === 'PUBLIC' && data.passcode) {
      context.addIssue({
        code: 'custom',
        path: ['passcode'],
        message: 'A passcode can only be set for private groups.',
      });
    }
  });

export const updateGroupSchema = z
  .object({
    name: groupNameSchema.optional(),
    description: groupDescriptionSchema,
    visibility: z.enum(['PUBLIC', 'PRIVATE']).optional(),
    passcode: groupPasscodeSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one group field must be provided.',
  })
  .superRefine((data, context) => {
    if (data.visibility === 'PRIVATE' && !data.passcode) {
      context.addIssue({
        code: 'custom',
        path: ['passcode'],
        message: 'A new passcode is required when making a group private.',
      });
    }

    if (data.visibility === 'PUBLIC' && data.passcode) {
      context.addIssue({
        code: 'custom',
        path: ['passcode'],
        message: 'A passcode can only be set for private groups.',
      });
    }
  });

export const joinGroupSchema = z.object({
  passcode: groupPasscodeSchema.optional(),
});

export const groupPaginationSchema = z.object({
  search: z.string().trim().max(100, 'Search cannot exceed 100 characters.').optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const groupIdParamsSchema = z.object({
  id: z.string().uuid('Invalid group ID.'),
});

export const groupMemberParamsSchema = z.object({
  id: z.string().uuid('Invalid group ID.'),
  userId: z.string().uuid('Invalid user ID.'),
});

export const transferGroupOwnershipSchema = z.object({
  userId: z.string().uuid('Invalid user ID.'),
});

export const createGroupMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Message content cannot be empty.')
    .max(2000, 'Message cannot exceed 2000 characters.'),
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;
export type JoinGroupInput = z.infer<typeof joinGroupSchema>;
export type CreateGroupMessageInput = z.infer<typeof createGroupMessageSchema>;
export type GroupPaginationInput = z.infer<typeof groupPaginationSchema>;
export type GroupIdParams = z.infer<typeof groupIdParamsSchema>;
export type GroupMemberParams = z.infer<typeof groupMemberParamsSchema>;
export type TransferGroupOwnershipInput = z.infer<typeof transferGroupOwnershipSchema>;
