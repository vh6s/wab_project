import { z } from 'zod';

export const adminBanUserSchema = z.object({
  isBanned: z.boolean(),
  banReason: z.string().max(500, 'Ban reason cannot exceed 500 characters.').optional(),
});

export const adminUpdateUserRoleSchema = z.object({
  roleName: z.enum(['USER', 'BUSINESS_OWNER', 'BUSINESS_EMPLOYEE', 'ADMIN']),
});

export type AdminBanUserInput = z.infer<typeof adminBanUserSchema>;
export type AdminUpdateUserRoleInput = z.infer<typeof adminUpdateUserRoleSchema>;

