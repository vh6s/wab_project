import { z } from 'zod';

const trimmedNullableString = (maxLength: number) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z.string().trim().max(maxLength).nullable().optional()
  );

export const createVenueProfileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  ownerId: z.string().uuid(),
});

export const venueProfileIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const venueEmployeeParamsSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
});

export const venueInvitationParamsSchema = z.object({
  venueProfileId: z.string().uuid(),
});

export const inviteVenueEmployeeSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
});

export const venueProfileListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  city: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  offset: z.coerce.number().int().min(0).default(0),
});

const venueGameSchema = z
  .object({
    gameId: z.string().uuid(),
    availableToPlay: z.boolean(),
    availableToRent: z.boolean(),
  })
  .refine((game) => game.availableToPlay || game.availableToRent, {
    message: 'A game must be available to play or rent.',
    path: ['availableToPlay'],
  });

export const updateVenueProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: trimmedNullableString(2000),
    address: trimmedNullableString(200),
    city: trimmedNullableString(100),
    contactEmail: z
      .preprocess(
        (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
        z.string().trim().email().nullable().optional()
      ),
    phone: trimmedNullableString(40),
    website: z
      .preprocess(
        (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
        z.string().trim().url().nullable().optional()
      ),
    games: z.array(venueGameSchema).max(500).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one venue profile field must be provided.',
  })
  .superRefine((data, context) => {
    if (!data.games) return;
    const gameIds = data.games.map((game) => game.gameId);
    if (new Set(gameIds).size !== gameIds.length) {
      context.addIssue({
        code: 'custom',
        path: ['games'],
        message: 'A game can only be listed once.',
      });
    }
  });

export type CreateVenueProfileInput = z.infer<typeof createVenueProfileSchema>;
export type VenueProfileListQuery = z.infer<typeof venueProfileListQuerySchema>;
export type UpdateVenueProfileInput = z.infer<typeof updateVenueProfileSchema>;
export type InviteVenueEmployeeInput = z.infer<typeof inviteVenueEmployeeSchema>;
