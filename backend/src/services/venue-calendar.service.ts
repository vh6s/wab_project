import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { prisma } from '../db.js';
import type {
  VenueAvailabilityCalendarQuery,
  VenueScheduleQuery,
} from '../schemas/venues.schema.js';
import { getManageableVenueAccess } from './venue-access.service.js';
import {
  BOOKING_STEP_MINUTES,
  MAX_BOOKING_DAYS_AHEAD,
  formatTime,
  getLocalDateTime,
  getVenueWeekday,
  minutesSinceMidnight,
} from './venue-booking.utils.js';
import { venueReservationSelect } from './venue-reservation.select.js';
import { VenueProfileServiceError } from './venues.service.js';

export type CalendarDayStatus =
  | 'PAST'
  | 'OUT_OF_RANGE'
  | 'CLOSED'
  | 'NO_CAPACITY'
  | 'AVAILABLE'
  | 'FULL';

function getMonthDates(month: string): string[] {
  const [yearStr, monthStr] = month.split('-');
  const year = Number(yearStr);
  const monthNum = Number(monthStr);
  const daysInMonth = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
  return Array.from({ length: daysInMonth }, (_, i) => {
    const day = String(i + 1).padStart(2, '0');
    return `${month}-${day}`;
  });
}

function addDaysIso(isoDate: string, days: number): string {
  const dt = new Date(`${isoDate}T12:00:00.000Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export async function getVenueAvailabilityCalendar(
  venueProfileId: string,
  query: VenueAvailabilityCalendarQuery
) {
  const venue = await prisma.venueProfile.findFirst({
    where: { id: venueProfileId, status: 'PUBLISHED' },
    select: { id: true, timeZone: true },
  });
  if (!venue) {
    throw new VenueProfileServiceError('Herna nebyla nalezena nebo není dostupná pro rezervace.', 404);
  }

  const dates = getMonthDates(query.month);
  const firstDate = dates[0]!;
  const lastDate = dates[dates.length - 1]!;
  const rangeStart = fromZonedTime(`${firstDate}T00:00:00`, venue.timeZone);
  const rangeEnd = fromZonedTime(`${addDaysIso(lastDate, 1)}T00:00:00`, venue.timeZone);

  const [openingHoursRows, tables, reservations] = await Promise.all([
    prisma.venueOpeningHours.findMany({ where: { venueProfileId } }),
    prisma.venueTable.findMany({
      where: { venueProfileId, isActive: true, capacity: { gte: query.partySize } },
      select: { id: true },
    }),
    prisma.venueReservation.findMany({
      where: {
        table: { venueProfileId, isActive: true, capacity: { gte: query.partySize } },
        status: 'CONFIRMED',
        startAt: { lt: rangeEnd },
        endAt: { gt: rangeStart },
      },
      select: { venueTableId: true, startAt: true, endAt: true },
    }),
  ]);

  const hoursByWeekday = new Map(openingHoursRows.map((h) => [h.weekday, h]));
  const now = new Date();
  const today = formatInTimeZone(now, venue.timeZone, 'yyyy-MM-dd');
  const maxDate = addDaysIso(today, MAX_BOOKING_DAYS_AHEAD);

  const days = dates.map((date) => {
    const weekday = getVenueWeekday(date);
    const hours = hoursByWeekday.get(weekday);
    const openTime = hours && !hours.isClosed ? hours.openTime : null;
    const closeTime = hours && !hours.isClosed ? hours.closeTime : null;

    if (date < today) {
      return { date, status: 'PAST' as CalendarDayStatus, availableSlotsCount: 0, totalSlotsCount: 0, openTime, closeTime };
    }
    if (date > maxDate) {
      return { date, status: 'OUT_OF_RANGE' as CalendarDayStatus, availableSlotsCount: 0, totalSlotsCount: 0, openTime, closeTime };
    }
    if (!hours || hours.isClosed || !openTime || !closeTime) {
      return { date, status: 'CLOSED' as CalendarDayStatus, availableSlotsCount: 0, totalSlotsCount: 0, openTime: null, closeTime: null };
    }
    if (tables.length === 0) {
      return { date, status: 'NO_CAPACITY' as CalendarDayStatus, availableSlotsCount: 0, totalSlotsCount: 0, openTime, closeTime };
    }

    const openMinutes = minutesSinceMidnight(openTime);
    const closeMinutes = minutesSinceMidnight(closeTime);
    const openingAt = getLocalDateTime(date, openTime, venue.timeZone);
    const closingAt = getLocalDateTime(date, closeTime, venue.timeZone);
    let availableSlotsCount = 0;
    let totalSlotsCount = 0;

    for (let m = openMinutes; m + query.durationMinutes <= closeMinutes; m += BOOKING_STEP_MINUTES) {
      const startAt = getLocalDateTime(date, formatTime(m), venue.timeZone);
      const endAt = new Date(startAt.getTime() + query.durationMinutes * 60_000);
      if (startAt <= now || startAt < openingAt || endAt > closingAt) continue;

      totalSlotsCount += 1;
      const hasFreeTable = tables.some(
        (table) =>
          !reservations.some(
            (res) => res.venueTableId === table.id && res.startAt < endAt && res.endAt > startAt
          )
      );
      if (hasFreeTable) availableSlotsCount += 1;
    }

    const status: CalendarDayStatus =
      totalSlotsCount === 0 ? 'FULL' : availableSlotsCount > 0 ? 'AVAILABLE' : 'FULL';

    return { date, status, availableSlotsCount, totalSlotsCount, openTime, closeTime };
  });

  return { month: query.month, timeZone: venue.timeZone, days };
}

export async function getVenueDailySchedule(
  userId: string,
  venueProfileId: string,
  query: VenueScheduleQuery
) {
  const { venueProfile, accessRole } = await getManageableVenueAccess(userId, venueProfileId);
  const timeZone = venueProfile.timeZone;
  const month = query.date.slice(0, 7);
  const monthDates = getMonthDates(month);
  const dayStart = fromZonedTime(`${query.date}T00:00:00`, timeZone);
  const dayEnd = fromZonedTime(`${addDaysIso(query.date, 1)}T00:00:00`, timeZone);
  const monthStart = fromZonedTime(`${monthDates[0]}T00:00:00`, timeZone);
  const monthEnd = fromZonedTime(`${addDaysIso(monthDates[monthDates.length - 1]!, 1)}T00:00:00`, timeZone);

  const [openingHours, tables, dayReservations, monthReservations] = await Promise.all([
    prisma.venueOpeningHours.findMany({
      where: { venueProfileId },
      select: { weekday: true, isClosed: true, openTime: true, closeTime: true },
      orderBy: { weekday: 'asc' },
    }),
    prisma.venueTable.findMany({
      where: { venueProfileId },
      select: { id: true, name: true, capacity: true, isActive: true },
      orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }],
    }),
    prisma.venueReservation.findMany({
      where: {
        table: { venueProfileId },
        status: 'CONFIRMED',
        startAt: { lt: dayEnd },
        endAt: { gt: dayStart },
      },
      select: venueReservationSelect,
      orderBy: { startAt: 'asc' },
    }),
    prisma.venueReservation.findMany({
      where: {
        table: { venueProfileId },
        status: 'CONFIRMED',
        startAt: { gte: monthStart, lt: monthEnd },
      },
      select: { startAt: true },
    }),
  ]);

  const monthReservationCounts: Record<string, number> = {};
  for (const res of monthReservations) {
    const localDay = formatInTimeZone(res.startAt, timeZone, 'yyyy-MM-dd');
    monthReservationCounts[localDay] = (monthReservationCounts[localDay] ?? 0) + 1;
  }

  return {
    date: query.date,
    timeZone,
    accessRole,
    openingHours,
    tables,
    reservations: dayReservations,
    monthReservationCounts,
  };
}
