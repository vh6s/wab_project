import { z } from 'zod';

export const createSessionSchema = z.object({
  title: z
    .string()
    .min(3, 'Session title must be at least 3 characters long.')
    .max(100, 'Session title cannot exceed 100 characters.'),
  description: z.string().max(2000, 'Description cannot exceed 2000 characters.').optional(),
  gameId: z.string().uuid('Please select a valid board game ID.'),
  pluginId: z.string().uuid('Invalid plugin ID format.').optional(),
  groupId: z.string().uuid('Invalid group ID format.').nullable().optional(),
  startTime: z.string().datetime({ message: 'Start time must be a valid ISO datetime string.' }),
  endTime: z.string().datetime({ message: 'End time must be a valid ISO datetime string.' }).optional(),
  locationType: z.enum(['OFFLINE', 'ONLINE']).optional().default('OFFLINE'),
  location: z.string().max(255, 'Location cannot exceed 255 characters.').optional(),
  minPlayers: z.number().int().min(1, 'Minimum players must be at least 1.').optional().default(2),
  maxPlayers: z.number().int().min(1, 'Maximum players must be at least 1.').optional().default(4),
  isPublic: z.boolean().optional().default(true),
  experienceLevel: z.enum(['ALL', 'BEGINNER', 'EXPERIENCED', 'COMPETITIVE']).optional().default('ALL'),
}).refine((data) => data.maxPlayers >= data.minPlayers, {
  message: 'Maximum players must be greater than or equal to minimum players.',
  path: ['maxPlayers'],
});

export const updateSessionStatusSchema = z.object({
  status: z.enum(['OPEN', 'FULL', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
});

export const updateGameStateSchema = z.object({
  gameState: z.record(z.string(), z.unknown()),
});

export const createSessionMessageSchema = z.object({
  content: z
    .string()
    .min(1, 'Message content cannot be empty.')
    .max(2000, 'Message cannot exceed 2000 characters.'),
});

export const finishSessionSchema = z.object({
  results: z.array(
    z.object({
      userId: z.string().uuid('Invalid user UUID.'),
      score: z.number().int().optional(),
      isWinner: z.boolean().optional(),
    })
  ).optional(),
});

export const setTurnSchema = z.object({
  targetUserId: z.string().uuid('Invalid user UUID.').optional(),
  turnOrderUserIds: z.array(z.string().uuid('Invalid user UUID.')).optional(),
  roundNumber: z.number().int().min(1).optional(),
  turnTimeoutSeconds: z.number().int().min(5).max(3600).optional(),
});

export const transferHostSchema = z.object({
  newHostUserId: z.string().uuid('Invalid user UUID for new host.'),
});

export const listSessionsPaginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

export type CreateSessionInput = z.infer<typeof createSessionSchema>;
export type UpdateSessionStatusInput = z.infer<typeof updateSessionStatusSchema>;
export type UpdateGameStateInput = z.infer<typeof updateGameStateSchema>;
export type CreateSessionMessageInput = z.infer<typeof createSessionMessageSchema>;
export type FinishSessionInput = z.infer<typeof finishSessionSchema>;
export type SetTurnInput = z.infer<typeof setTurnSchema>;
export type TransferHostInput = z.infer<typeof transferHostSchema>;
export type ListSessionsPaginationInput = z.infer<typeof listSessionsPaginationSchema>;

