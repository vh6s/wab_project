import { z } from 'zod';

export const updateCollectionItemSchema = z.object({
  isOwned: z.boolean().optional(),
  isFavorite: z.boolean().optional(),
  inWishlist: z.boolean().optional(),
  rating: z.number().int().min(1).max(10).nullable().optional(),
  notes: z.string().max(1000, 'Notes cannot exceed 1000 characters.').nullable().optional(),
});

export type UpdateCollectionItemInput = z.infer<typeof updateCollectionItemSchema>;

