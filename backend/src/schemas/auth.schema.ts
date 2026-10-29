import { z } from 'zod';

/**
 * Validation schema for user registration.
 */
export const registerSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters long.')
    .max(30, 'Username cannot exceed 30 characters.')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Username can only contain alphanumeric characters, underscores, and hyphens.'),
  password: z.string().min(6, 'Password must be at least 6 characters long.'),
  role: z.enum(['USER', 'BUSINESS_OWNER', 'BUSINESS_EMPLOYEE', 'ADMIN']).optional().default('USER'),
});

/**
 * Validation schema for user authentication (login).
 */
export const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
