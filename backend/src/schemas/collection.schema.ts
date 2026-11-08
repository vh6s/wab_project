import { z } from 'zod';

export const updateCollectionItemSchema = z.object({
  isOwned: z.boolean().optional(),
  isFavorite: z.boolean().optional(),
  inWishlist: z.boolean().optional(),
  rating: z.number().int().min(1).max(10).nullable().optional(),
  notes: z.string().max(1000, 'Notes cannot exceed 1000 characters.').nullable().optional(),
});

export type UpdateCollectionItemInput = z.infer<typeof updateCollectionItemSchema>;


export const collectionPaginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).default(0),
});

export type CollectionPaginationInput = z.infer<typeof collectionPaginationSchema>;
