import { z } from 'zod';

export const listingConditionSchema = z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'WORN']);

const listingFieldsSchema = z.object({
  title: z.string().trim().min(3, 'Title must have at least 3 characters.').max(100),
  description: z.string().trim().max(2000).nullable().optional(),
  price: z.number().int().min(0).max(1000000),
  city: z.string().trim().max(80).nullable().optional(),
  condition: listingConditionSchema.optional(),
  gameId: z.uuid().nullable().optional(),
});

export const createListingSchema = listingFieldsSchema;

export const updateListingSchema = listingFieldsSchema
  .partial()
  .extend({ status: z.enum(['ACTIVE', 'SOLD']).optional() });

export const listListingsQuerySchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  gameId: z.uuid().optional(),
  city: z.string().trim().min(1).max(80).optional(),
  condition: listingConditionSchema.optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export type CreateListingInput = z.infer<typeof createListingSchema>;
export type UpdateListingInput = z.infer<typeof updateListingSchema>;
export type ListListingsQuery = z.infer<typeof listListingsQuerySchema>;

export const sendBazaarMessageSchema = z.object({
  content: z.string().trim().min(1, 'Message cannot be empty.').max(1000),
  buyerId: z.uuid().optional(),
});

export const bazaarThreadQuerySchema = z.object({
  buyerId: z.uuid().optional(),
});

export type SendBazaarMessageInput = z.infer<typeof sendBazaarMessageSchema>;