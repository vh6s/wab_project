import { z } from 'zod';

/**
 * Validation schema for creating a new board game.
 */
export const createGameSchema = z
  .object({
    bggId: z.number().int().positive().optional(),
    title: z
      .string()
      .min(1, 'Game title is required.')
      .max(150, 'Game title cannot exceed 150 characters.'),
    description: z.string().max(4000, 'Description cannot exceed 4000 characters.').optional(),
    minPlayers: z
      .number({ message: 'minPlayers must be a number.' })
      .int()
      .min(1, 'Minimum players must be at least 1.')
      .default(1),
    maxPlayers: z
      .number({ message: 'maxPlayers must be a number.' })
      .int()
      .min(1, 'Maximum players must be at least 1.')
      .default(4),
    playTimeMinutes: z
      .number({ message: 'playTimeMinutes must be a number.' })
      .int()
      .min(1, 'Play time must be a positive integer.')
      .optional(),
    minAge: z
      .number({ message: 'minAge must be a number.' })
      .int()
      .min(1, 'Minimum age must be positive.')
      .optional(),
    category: z.string().max(60, 'Category cannot exceed 60 characters.').optional(),
    imageUrl: z.string().url('Image URL must be a valid URL.').optional(),
    yearPublished: z.number().int().min(-3000).max(2100).optional(),
    bggRank: z.number().int().positive().optional(),
    averageRating: z.number().min(0).max(10).optional(),
    bayesAverage: z.number().min(0).max(10).optional(),
    usersRated: z.number().int().min(0).optional(),
    isExpansion: z.boolean().optional(),
  })
  .refine((data) => data.maxPlayers >= data.minPlayers, {
    message: 'Maximum players must be greater than or equal to minimum players.',
    path: ['maxPlayers'],
  });

export type CreateGameInput = z.infer<typeof createGameSchema>;
