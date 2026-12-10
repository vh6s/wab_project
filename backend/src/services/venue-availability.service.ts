import { prisma } from '../db.js';
import type { VenueAvailabilityQuery } from '../schemas/venues.schema.js';
import { VenueProfileServiceError } from './venues.service.js';
import {
  BOOKING_STEP_MINUTES,
  formatTime,
  getLocalDateTime,
  getVenueWeekday,
  minutesSinceMidnight,
  validateBookingDate,
} from './venue-booking.utils.js';

async function getPublicVenue(venueProfileId: string) {
  const venue = await prisma.venueProfile.findFirst({
    where: { id: venueProfileId, status: 'PUBLISHED' },
    select: { id: true, timeZone: true },
  });
  if (!venue) {
    throw new VenueProfileServiceError('Herna nebyla nalezena nebo není dostupná pro rezervace.', 404);
  }
  return venue;
}

export async function getVenueAvailability(
  venueProfileId: string,
  input: VenueAvailabilityQuery
) {
  const venue = await getPublicVenue(venueProfileId);
  validateBookingDate(input.date, venue.timeZone);

  const weekday = getVenueWeekday(input.date);
  const [hours, tables] = await Promise.all([
    prisma.venueOpeningHours.findUnique({
      where: { venueProfileId_weekday: { venueProfileId, weekday } },
    }),
    prisma.venueTable.findMany({
      where: { venueProfileId, isActive: true, capacity: { gte: input.partySize } },
      select: { id: true, name: true, capacity: true },
      orderBy: { createdAt: 'asc' },
    }),
  ]);
  if (!hours || hours.isClosed || !hours.openTime || !hours.closeTime || tables.length === 0) {
    return { timeZone: venue.timeZone, slots: [] };
  }

  const openMinutes = minutesSinceMidnight(hours.openTime);
  const closeMinutes = minutesSinceMidnight(hours.closeTime);
  const openingAt = getLocalDateTime(input.date, hours.openTime, venue.timeZone);
  const closingAt = getLocalDateTime(input.date, hours.closeTime, venue.timeZone);
  const reservations = await prisma.venueReservation.findMany({
    where: {
      venueTableId: { in: tables.map(({ id }) => id) },
      status: 'CONFIRMED',
      startAt: { lt: closingAt },
      endAt: { gt: openingAt },
    },
    select: { venueTableId: true, startAt: true, endAt: true },
  });

  const now = new Date();
  const slots: Array<{
    startAt: string;
    endAt: string;
    tables: Array<(typeof tables)[number] & { isAvailable: boolean }>;
  }> = [];
  for (
    let startMinute = openMinutes;
    startMinute + input.durationMinutes <= closeMinutes;
    startMinute += BOOKING_STEP_MINUTES
  ) {
    const startAt = getLocalDateTime(input.date, formatTime(startMinute), venue.timeZone);
    const endAt = new Date(startAt.getTime() + input.durationMinutes * 60_000);
    if (startAt <= now || startAt < openingAt || endAt > closingAt) continue;

    const tablesWithAvailability = tables.map((table) => ({
      ...table,
      isAvailable: !reservations.some(
          (reservation) =>
            reservation.venueTableId === table.id &&
            reservation.startAt < endAt &&
            reservation.endAt > startAt
        ),
    }));
    slots.push({
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      tables: tablesWithAvailability,
    });
  }

  return { timeZone: venue.timeZone, slots };
}
