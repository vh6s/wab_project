import { z } from 'zod';

const optionalTrimmedString = (maxLength: number) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().trim().max(maxLength).nullable().optional()
  );

/**
 * Validation schema for creating a new tournament or league.
 */
export const createTournamentSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Tournament title must be at least 3 characters long.')
      .max(120, 'Tournament title cannot exceed 120 characters.'),
    description: optionalTrimmedString(2000),
    gameId: z.string().uuid('Invalid board game UUID.'),
    pluginId: z.string().uuid('Invalid plugin UUID.').nullable().optional(),
    groupId: z.string().uuid('Invalid group UUID.').nullable().optional(),
    isPublic: z.boolean().optional().default(true),
    format: z
      .enum(['SINGLE_ELIMINATION', 'ROUND_ROBIN', 'GROUPS_AND_PLAYOFF'])
      .optional()
      .default('SINGLE_ELIMINATION'),
    locationType: z.enum(['OFFLINE', 'ONLINE']).optional().default('OFFLINE'),
    location: optionalTrimmedString(200),
    startTime: z.string().datetime('Start time must be a valid ISO 8601 datetime.'),
    minParticipants: z.coerce.number().int().min(2).max(128).optional().default(2),
    maxParticipants: z.coerce.number().int().min(2).max(128).optional().default(16),
    groupCount: z.coerce.number().int().min(2).max(8).optional().default(2),
    advancingPerGroup: z.coerce.number().int().min(1).max(4).optional().default(1),
    rulesNotes: optionalTrimmedString(2000),
    prizeDescription: optionalTrimmedString(500),
  })
  .superRefine((data, ctx) => {
    if (data.maxParticipants < data.minParticipants) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxParticipants'],
        message: 'Maximum participants must be greater than or equal to minimum participants.',
      });
    }

    if (data.format === 'GROUPS_AND_PLAYOFF') {
      if (data.maxParticipants < data.groupCount * 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['groupCount'],
          message: 'Maximum participants must allow at least 2 players per group.',
        });
      }
      if (data.groupCount * data.advancingPerGroup < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['advancingPerGroup'],
          message: 'At least 2 players must advance to the playoff stage.',
        });
      }
    }
  });

/**
 * Validation schema for updating tournament metadata before start.
 */
export const updateTournamentSchema = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  description: optionalTrimmedString(2000),
  locationType: z.enum(['OFFLINE', 'ONLINE']).optional(),
  location: optionalTrimmedString(200),
  startTime: z.string().datetime().optional(),
  rulesNotes: optionalTrimmedString(2000),
  prizeDescription: optionalTrimmedString(500),
});

/**
 * Validation schema for filtering & paginating tournament listings.
 */
export const listTournamentsQuerySchema = z.object({
  status: z
    .enum(['REGISTRATION', 'GROUP_STAGE', 'PLAYOFF', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'ALL'])
    .optional(),
  format: z.enum(['SINGLE_ELIMINATION', 'ROUND_ROBIN', 'GROUPS_AND_PLAYOFF', 'ALL']).optional(),
  locationType: z.enum(['OFFLINE', 'ONLINE']).optional(),
  gameId: z.string().uuid().optional(),
  groupId: z.string().uuid().optional(),
  scope: z.enum(['all', 'my-groups']).optional(),
  search: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(24),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

export const tournamentIdParamsSchema = z.object({
  id: z.string().uuid('Invalid tournament UUID.'),
});

export const tournamentParticipantParamsSchema = z.object({
  id: z.string().uuid('Invalid tournament UUID.'),
  userId: z.string().uuid('Invalid user UUID.'),
});

export const tournamentMatchParamsSchema = z.object({
  id: z.string().uuid('Invalid tournament UUID.'),
  matchId: z.string().uuid('Invalid match UUID.'),
});

/**
 * Validation schema for recording a match score and outcome.
 */
export const recordMatchResultSchema = z.object({
  player1Score: z.coerce.number().int().min(-99999).max(999999).nullable().optional(),
  player2Score: z.coerce.number().int().min(-99999).max(999999).nullable().optional(),
  winnerId: z.string().uuid('Invalid winner participant UUID.').nullable().optional(),
  isDraw: z.boolean().optional().default(false),
});

export type CreateTournamentInput = z.infer<typeof createTournamentSchema>;
export type UpdateTournamentInput = z.infer<typeof updateTournamentSchema>;
export type ListTournamentsQuery = z.infer<typeof listTournamentsQuerySchema>;
export type RecordMatchResultInput = z.infer<typeof recordMatchResultSchema>;
