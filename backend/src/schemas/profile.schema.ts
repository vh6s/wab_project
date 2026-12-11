import { z } from 'zod';

const emptyToNull = (val: unknown) =>
  typeof val === 'string' && val.trim() === '' ? null : val;

/**
 * Validation schema for updating the authenticated player's own profile metadata.
 */
export const updateMyProfileSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Přezdívka musí mít alespoň 3 znaky.')
    .max(30, 'Přezdívka může mít nejvýše 30 znaků.')
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      'Přezdívka může obsahovat pouze písmena bez diakritiky, číslice, tečku, podtržítko a pomlčku.'
    )
    .optional(),
  bio: z.preprocess(
    emptyToNull,
    z.string().trim().max(500, 'Osobní popis může mít nejvýše 500 znaků.').nullable().optional()
  ),
  avatarUrl: z.preprocess(
    emptyToNull,
    z
      .string()
      .trim()
      .max(1024, 'Odkaz na avatar je příliš dlouhý.')
      .url('Zadejte prosím platnou webovou adresu obrázku.')
      .refine(
        (value) => value.startsWith('https://') || value.startsWith('http://'),
        'Odkaz na avatar musí začínat http:// nebo https://.'
      )
      .nullable()
      .optional()
  ),
});

export type UpdateMyProfileInput = z.infer<typeof updateMyProfileSchema>;
