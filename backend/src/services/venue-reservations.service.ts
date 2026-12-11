import { formatInTimeZone } from 'date-fns-tz';
import { prisma } from '../db.js';
import type { CreateVenueReservationInput } from '../schemas/venues.schema.js';
import { VenueProfileServiceError, getOwnedVenueProfile } from './venues.service.js';
import {
  BOOKING_STEP_MINUTES,
  getLocalDateTime,
  getVenueWeekday,
  minutesSinceMidnight,
  validateBookingDate,
} from './venue-booking.utils.js';
import { venueReservationSelect } from './venue-reservation.select.js';

export async function createVenueReservation(
  userId: string,
  venueProfileId: string,
  input: CreateVenueReservationInput
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isBanned: true },
  });
  if (!user || user.isBanned) {
    throw new VenueProfileServiceError('Tento účet nemůže vytvářet rezervace.', 409);
  }

  const startAt = new Date(input.startAt);
  const now = new Date();
  if (startAt <= now) {
    throw new VenueProfileServiceError('Vyberte budoucí termín rezervace.', 400);
  }
  const endAt = new Date(startAt.getTime() + input.durationMinutes * 60_000);

  return prisma.$transaction(async (transaction) => {
    // Lock the table so concurrent bookings cannot both pass the overlap check.
    const lockedTables = await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "venue_tables" WHERE "id" = ${input.tableId} FOR UPDATE
    `;
    if (lockedTables.length === 0) {
      throw new VenueProfileServiceError('Stůl nebyl nalezen.', 404);
    }

    const table = await transaction.venueTable.findUnique({
      where: { id: input.tableId },
      select: {
        id: true,
        name: true,
        capacity: true,
        isActive: true,
        venueProfileId: true,
        venueProfile: {
          select: {
            id: true,
            name: true,
            city: true,
            status: true,
            timeZone: true,
          },
        },
      },
    });
    if (!table || table.venueProfileId !== venueProfileId) {
      throw new VenueProfileServiceError('Stůl nebyl nalezen v této herně.', 404);
    }
    if (!table.isActive || table.venueProfile.status !== 'PUBLISHED') {
      throw new VenueProfileServiceError('Tento stůl není dostupný pro rezervace.', 409);
    }
    if (input.partySize > table.capacity) {
      throw new VenueProfileServiceError('Vybraný stůl nemá dostatek míst.', 409);
    }

    await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "venue_profiles" WHERE "id" = ${venueProfileId} FOR UPDATE
    `;
    const localDate = formatInTimeZone(startAt, table.venueProfile.timeZone, 'yyyy-MM-dd');
    validateBookingDate(localDate, table.venueProfile.timeZone);
    const weekday = getVenueWeekday(localDate);
    const hours = await transaction.venueOpeningHours.findUnique({
      where: { venueProfileId_weekday: { venueProfileId, weekday } },
    });
    if (!hours || hours.isClosed || !hours.openTime || !hours.closeTime) {
      throw new VenueProfileServiceError('Herna je ve zvoleném čase zavřená.', 409);
    }

    const localStartTime = formatInTimeZone(startAt, table.venueProfile.timeZone, 'HH:mm');
    const startMinute = minutesSinceMidnight(localStartTime);
    const openingMinute = minutesSinceMidnight(hours.openTime);
    const closingAt = getLocalDateTime(localDate, hours.closeTime, table.venueProfile.timeZone);
    if (
      startMinute < openingMinute ||
      (startMinute - openingMinute) % BOOKING_STEP_MINUTES !== 0 ||
      startAt.getUTCSeconds() !== 0 ||
      startAt.getUTCMilliseconds() !== 0 ||
      endAt > closingAt
    ) {
      throw new VenueProfileServiceError('Zvolený termín je mimo otevírací dobu herny.', 409);
    }

    const conflict = await transaction.venueReservation.findFirst({
      where: {
        venueTableId: table.id,
        status: 'CONFIRMED',
        startAt: { lt: endAt },
        endAt: { gt: startAt },
      },
      select: { id: true },
    });
    if (conflict) {
      throw new VenueProfileServiceError('Tento stůl už je v daném čase rezervovaný.', 409);
    }

    return transaction.venueReservation.create({
      data: {
        venueTableId: table.id,
        userId,
        startAt,
        endAt,
        partySize: input.partySize,
        note: input.note ?? null,
        status: 'CONFIRMED',
      },
      select: venueReservationSelect,
    });
  });
}
