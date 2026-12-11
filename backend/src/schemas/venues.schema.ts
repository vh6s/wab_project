import { z } from 'zod';

const trimmedNullableString = (maxLength: number) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z.string().trim().max(maxLength).nullable().optional()
  );

const validCalendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((date) => {
    const parsed = new Date(`${date}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
  });

export const createVenueProfileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  ownerId: z.string().uuid(),
});

export const adminUpdateVenueProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    ownerId: z.string().uuid().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided.',
  });

export const createVenueGameLoanSchema = z.object({ gameId: z.string().uuid() });
export const venueGameLoanParamsSchema = z.object({ id: z.string().uuid(), loanId: z.string().uuid() });
export const venueProfileIdParamsSchema = z.object({ id: z.string().uuid() });
export const venueEmployeeParamsSchema = z.object({ id: z.string().uuid(), userId: z.string().uuid() });
export const venueInvitationParamsSchema = z.object({ venueProfileId: z.string().uuid() });
export const venueReservationIdParamsSchema = z.object({ reservationId: z.string().uuid() });
export const venueReservationParamsSchema = z.object({ id: z.string().uuid(), reservationId: z.string().uuid() });
export const venueTableParamsSchema = z.object({ id: z.string().uuid(), tableId: z.string().uuid() });

export const inviteVenueEmployeeSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
});

const venueTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const venueOpeningHoursSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    isClosed: z.boolean(),
    openTime: venueTimeSchema.nullable(),
    closeTime: venueTimeSchema.nullable(),
  })
  .superRefine((hours, context) => {
    if (hours.isClosed) return;
    if (!hours.openTime || !hours.closeTime || hours.openTime >= hours.closeTime) {
      context.addIssue({
        code: 'custom',
        path: ['closeTime'],
        message: 'Closing time must be later than opening time.',
      });
    }
  });

export const updateVenueBookingSettingsSchema = z
  .object({
    timeZone: z.string().trim().min(1).max(100),
    openingHours: z.array(venueOpeningHoursSchema).length(7),
  })
  .superRefine(({ openingHours }, context) => {
    if (new Set(openingHours.map(({ weekday }) => weekday)).size !== 7) {
      context.addIssue({
        code: 'custom',
        path: ['openingHours'],
        message: 'Opening hours must include each weekday exactly once.',
      });
    }
  });

export const createVenueTableSchema = z.object({
  name: z.string().trim().min(1).max(80),
  capacity: z.number().int().min(1).max(100),
});

export const updateVenueTableSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    capacity: z.number().int().min(1).max(100).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one table field must be provided.',
  });

export const venueAvailabilityQuerySchema = z.object({
  date: validCalendarDate,
  durationMinutes: z.coerce.number().int().min(60).max(240).refine((value) => value % 30 === 0),
  partySize: z.coerce.number().int().min(1).max(100),
});

export const venueAvailabilityCalendarQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  durationMinutes: z.coerce.number().int().min(60).max(240).refine((value) => value % 30 === 0).default(120),
  partySize: z.coerce.number().int().min(1).max(100).default(2),
});

export const venueScheduleQuerySchema = z.object({ date: validCalendarDate });

export const venueGeocodeQuerySchema = z.object({
  q: z.string().trim().min(2).max(160),
});

export const venueReverseGeocodeQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

export const venueReservationsListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const createVenueReservationSchema = z.object({
  tableId: z.string().uuid(),
  startAt: z.string().datetime({ offset: true }),
  durationMinutes: z.number().int().min(60).max(240).refine((value) => value % 30 === 0),
  partySize: z.number().int().min(1).max(100),
  note: trimmedNullableString(300),
});

export const venueProfileListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  city: z.string().trim().max(100).optional(),
  hasTables: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === true || v === 'true')),
  hasRentals: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === true || v === 'true')),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().min(1).max(500).default(25),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  offset: z.coerce.number().int().min(0).default(0),
});

const venueGameSchema = z
  .object({
    gameId: z.string().uuid(),
    availableToPlay: z.boolean(),
    availableToRent: z.boolean(),
    copyCount: z.number().int().min(1).max(1000).default(1),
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
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    contactEmail: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
      z.string().trim().email().nullable().optional()
    ),
    phone: trimmedNullableString(40),
    website: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
      z.string().trim().url().nullable().optional()
    ),
    games: z.array(venueGameSchema).max(2000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one venue profile field must be provided.',
  })
  .superRefine((data, context) => {
    if (data.latitude !== undefined || data.longitude !== undefined) {
      const bothNull = data.latitude === null && data.longitude === null;
      const bothNumbers = typeof data.latitude === 'number' && typeof data.longitude === 'number';
      if (!bothNull && !bothNumbers) {
        context.addIssue({
          code: 'custom',
          path: ['latitude'],
          message: 'Latitude and longitude must both be provided or both cleared.',
        });
      }
    }
    if (data.games && new Set(data.games.map((g) => g.gameId)).size !== data.games.length) {
      context.addIssue({ code: 'custom', path: ['games'], message: 'A game can only be listed once.' });
    }
  });

export const venueStatisticsQuerySchema = z.object({
  days: z
    .preprocess(
      (value) => (value === undefined || value === '' ? 90 : Number(value)),
      z.union([z.literal(30), z.literal(90), z.literal(365)])
    )
    .default(90),
});

export type CreateVenueProfileInput = z.infer<typeof createVenueProfileSchema>;
export type AdminUpdateVenueProfileInput = z.infer<typeof adminUpdateVenueProfileSchema>;
export type VenueProfileListQuery = z.infer<typeof venueProfileListQuerySchema>;
export type UpdateVenueProfileInput = z.infer<typeof updateVenueProfileSchema>;
export type InviteVenueEmployeeInput = z.infer<typeof inviteVenueEmployeeSchema>;
export type UpdateVenueBookingSettingsInput = z.infer<typeof updateVenueBookingSettingsSchema>;
export type CreateVenueTableInput = z.infer<typeof createVenueTableSchema>;
export type UpdateVenueTableInput = z.infer<typeof updateVenueTableSchema>;
export type VenueAvailabilityQuery = z.infer<typeof venueAvailabilityQuerySchema>;
export type VenueAvailabilityCalendarQuery = z.infer<typeof venueAvailabilityCalendarQuerySchema>;
export type VenueScheduleQuery = z.infer<typeof venueScheduleQuerySchema>;
export type VenueGeocodeQuery = z.infer<typeof venueGeocodeQuerySchema>;
export type VenueReservationsListQuery = z.infer<typeof venueReservationsListQuerySchema>;
export type CreateVenueReservationInput = z.infer<typeof createVenueReservationSchema>;
export type CreateVenueGameLoanInput = z.infer<typeof createVenueGameLoanSchema>;
export type VenueStatisticsQuery = z.infer<typeof venueStatisticsQuerySchema>;
