import { z } from 'zod';

export const uploadBazaarImageSchema = z.object({
  imageData: z
    .string()
    .max(100000, 'Image is too large.')
    .regex(
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/,
      'Image must be a base64 encoded JPEG, PNG or WebP.'
    ),
});

export type UploadBazaarImageInput = z.infer<typeof uploadBazaarImageSchema>;