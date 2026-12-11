import { prisma } from '../db.js';
import type { VenueStatisticsQuery } from '../schemas/venues.schema.js';
import { VenueProfileServiceError, getOwnedVenueProfile } from './venues.service.js';

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const WEEK_IN_MILLISECONDS = 7 * DAY_IN_MILLISECONDS;
const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

interface LoanEvent {
  timestamp: number;
  change: 1 | -1;
}

interface LocalDateParts {
  year: number;
  month: number;
  day: number;
  weekday: number;
  hour: number;
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function getLocalDateParts(date: Date, timeZone: string): LocalDateParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const year = Number(parts.find(({ type }) => type === 'year')?.value);
  const month = Number(parts.find(({ type }) => type === 'month')?.value);
  const day = Number(parts.find(({ type }) => type === 'day')?.value);
  const weekdayName = parts.find(({ type }) => type === 'weekday')?.value;
  const hourValue = parts.find(({ type }) => type === 'hour')?.value;
  const weekday = weekdayName ? WEEKDAY_INDEX[weekdayName] : undefined;
  const hour = hourValue === undefined ? undefined : Number(hourValue);

  if (
    Number.isNaN(year) ||
    Number.isNaN(month) ||
    Number.isNaN(day) ||
    weekday === undefined ||
    hour === undefined ||
    Number.isNaN(hour)
  ) {
    throw new VenueProfileServiceError('Unable to calculate venue statistics.', 409);
  }

  return { year, month, day, weekday, hour };
}

function getMondayKey(parts: LocalDateParts): string {
  const daysSinceMonday = (parts.weekday + 6) % 7;
  const mondayUtc = Date.UTC(parts.year, parts.month - 1, parts.day - daysSinceMonday);
  return new Date(mondayUtc).toISOString().slice(0, 10);
}

function buildWeeklyBuckets(
  periodStart: Date,
  periodEnd: Date,
  timeZone: string
): Map<string, { reservations: number; guests: number }> {
  const startMonday = getMondayKey(getLocalDateParts(periodStart, timeZone));
  const endMonday = getMondayKey(getLocalDateParts(periodEnd, timeZone));
  const buckets = new Map<string, { reservations: number; guests: number }>();

  let cursor = Date.parse(`${startMonday}T00:00:00.000Z`);
  const endCursor = Date.parse(`${endMonday}T00:00:00.000Z`);
  while (cursor <= endCursor) {
    const key = new Date(cursor).toISOString().slice(0, 10);
    buckets.set(key, { reservations: 0, guests: 0 });
    cursor += WEEK_IN_MILLISECONDS;
  }

  return buckets;
}

function getPeakConcurrentLoans(
  loans: Array<{ borrowedAt: Date; returnedAt: Date | null }>,
  periodStart: Date,
  periodEnd: Date
): number {
  const events: LoanEvent[] = [];

  for (const loan of loans) {
    const start = Math.max(loan.borrowedAt.getTime(), periodStart.getTime());
    const end = Math.min(loan.returnedAt?.getTime() ?? periodEnd.getTime(), periodEnd.getTime());
    if (start >= end) continue;

    events.push({ timestamp: start, change: 1 }, { timestamp: end, change: -1 });
  }

  events.sort((left, right) => left.timestamp - right.timestamp || left.change - right.change);

  let concurrentLoans = 0;
  let peakConcurrentLoans = 0;
  for (const event of events) {
    concurrentLoans += event.change;
    peakConcurrentLoans = Math.max(peakConcurrentLoans, concurrentLoans);
  }
  return peakConcurrentLoans;
}

export async function getVenueStatistics(
  ownerId: string,
  venueProfileId: string,
  days: VenueStatisticsQuery['days'] = 90
) {
  const venueProfile = await getOwnedVenueProfile(ownerId, venueProfileId);
  const periodEnd = new Date();
  const periodStart = new Date(periodEnd.getTime() - days * DAY_IN_MILLISECONDS);
  const rentableGames = venueProfile.games.filter(({ availableToRent }) => availableToRent);
  const gameIds = rentableGames.map(({ gameId }) => gameId);

  const [loans, reservations] = await Promise.all([
    prisma.venueGameLoan.findMany({
      where: {
        venueProfileId,
        gameId: { in: gameIds },
        borrowedAt: { lt: periodEnd },
        OR: [{ returnedAt: null }, { returnedAt: { gt: periodStart } }],
      },
      select: {
        gameId: true,
        borrowedAt: true,
        dueAt: true,
        returnedAt: true,
        status: true,
      },
    }),
    prisma.venueReservation.findMany({
      where: {
        table: { venueProfileId },
        startAt: { gte: periodStart, lt: periodEnd },
      },
      select: {
        startAt: true,
        partySize: true,
        status: true,
        userId: true,
        table: { select: { capacity: true } },
      },
    }),
  ]);

  const loansByGameId = new Map<string, typeof loans>();
  for (const loan of loans) {
    const gameLoans = loansByGameId.get(loan.gameId);
    if (gameLoans) {
      gameLoans.push(loan);
    } else {
      loansByGameId.set(loan.gameId, [loan]);
    }
  }

  const gameStatistics = rentableGames
    .map((game) => {
      const gameLoans = loansByGameId.get(game.gameId) ?? [];
      const totalLoans = gameLoans.filter(
        ({ borrowedAt }) => borrowedAt >= periodStart && borrowedAt < periodEnd
      ).length;
      const peakConcurrentLoans = getPeakConcurrentLoans(gameLoans, periodStart, periodEnd);
      return {
        gameId: game.gameId,
        title: game.game.title,
        copyCount: game.copyCount,
        totalLoans,
        peakConcurrentLoans,
        shouldAddCopies: peakConcurrentLoans >= game.copyCount && peakConcurrentLoans > 0,
      };
    })
    .sort((left, right) => right.totalLoans - left.totalLoans || left.title.localeCompare(right.title));

  const loansStartedInPeriod = loans.filter(
    ({ borrowedAt }) => borrowedAt >= periodStart && borrowedAt < periodEnd
  );
  const activeLoans = loans.filter(({ status }) => status === 'BORROWED');
  const overdueLoans = activeLoans.filter(({ dueAt }) => dueAt < periodEnd);
  const returnedLoansInPeriod = loans.filter(
    ({ status, returnedAt }) =>
      status === 'RETURNED' &&
      returnedAt !== null &&
      returnedAt >= periodStart &&
      returnedAt < periodEnd
  );
  const onTimeReturns = returnedLoansInPeriod.filter(
    ({ returnedAt, dueAt }) => returnedAt !== null && returnedAt <= dueAt
  );
  const unusedGamesCount = gameStatistics.filter(({ totalLoans }) => totalLoans === 0).length;

  const confirmedReservations = reservations.filter(({ status }) => status === 'CONFIRMED');
  const cancelledCount = reservations.length - confirmedReservations.length;
  const cancellationRate =
    reservations.length === 0 ? 0 : roundToOneDecimal((cancelledCount / reservations.length) * 100);

  let totalGuests = 0;
  let totalCapacity = 0;
  const customerBookingCounts = new Map<string, number>();
  const weekdayCounts = new Map<number, number>(
    Array.from({ length: 7 }, (_, weekday): [number, number] => [weekday, 0])
  );
  const startHourCounts = new Map<number, number>();
  const weeklyBuckets = buildWeeklyBuckets(periodStart, periodEnd, venueProfile.timeZone);

  for (const reservation of confirmedReservations) {
    totalGuests += reservation.partySize;
    totalCapacity += reservation.table.capacity;
    customerBookingCounts.set(
      reservation.userId,
      (customerBookingCounts.get(reservation.userId) ?? 0) + 1
    );

    const localParts = getLocalDateParts(reservation.startAt, venueProfile.timeZone);
    weekdayCounts.set(localParts.weekday, (weekdayCounts.get(localParts.weekday) ?? 0) + 1);
    startHourCounts.set(localParts.hour, (startHourCounts.get(localParts.hour) ?? 0) + 1);

    const weekKey = getMondayKey(localParts);
    const bucket = weeklyBuckets.get(weekKey);
    if (bucket) {
      bucket.reservations += 1;
      bucket.guests += reservation.partySize;
    } else {
      weeklyBuckets.set(weekKey, { reservations: 1, guests: reservation.partySize });
    }
  }

  const uniqueCustomers = customerBookingCounts.size;
  const repeatCustomers = [...customerBookingCounts.values()].filter((count) => count > 1).length;
  const repeatCustomerRate =
    uniqueCustomers === 0 ? 0 : roundToOneDecimal((repeatCustomers / uniqueCustomers) * 100);
  const averagePartySize =
    confirmedReservations.length === 0
      ? 0
      : roundToOneDecimal(totalGuests / confirmedReservations.length);
  const seatUtilizationRate =
    totalCapacity === 0 ? 0 : roundToOneDecimal((totalGuests / totalCapacity) * 100);

  return {
    period: { startAt: periodStart, endAt: periodEnd, days },
    games: gameStatistics,
    loans: {
      total: loansStartedInPeriod.length,
      active: activeLoans.length,
      overdue: overdueLoans.length,
      returned: returnedLoansInPeriod.length,
      onTimeReturnRate:
        returnedLoansInPeriod.length === 0
          ? null
          : roundToOneDecimal((onTimeReturns.length / returnedLoansInPeriod.length) * 100),
      unusedGamesCount,
    },
    reservations: {
      total: confirmedReservations.length,
      confirmed: confirmedReservations.length,
      cancelled: cancelledCount,
      cancellationRate,
      totalGuests,
      averagePartySize,
      seatUtilizationRate,
      uniqueCustomers,
      repeatCustomers,
      repeatCustomerRate,
      weeklyTrend: [...weeklyBuckets]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([weekStart, counts]) => ({
          weekStart,
          reservations: counts.reservations,
          guests: counts.guests,
        })),
      weekdays: [...weekdayCounts]
        .map(([weekday, count]) => ({ weekday, count }))
        .sort((left, right) => right.count - left.count || left.weekday - right.weekday),
      startHours: [...startHourCounts]
        .map(([hour, count]) => ({ hour, count }))
        .sort((left, right) => right.count - left.count || left.hour - right.hour),
    },
  };
}
