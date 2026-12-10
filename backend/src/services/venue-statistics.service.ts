import { prisma } from '../db.js';
import { VenueProfileServiceError, getOwnedVenueProfile } from './venues.service.js';

const STATISTICS_WINDOW_DAYS = 90;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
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

function getLocalWeekdayAndHour(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const weekdayName = parts.find(({ type }) => type === 'weekday')?.value;
  const hourValue = parts.find(({ type }) => type === 'hour')?.value;
  const weekday = weekdayName ? WEEKDAY_INDEX[weekdayName] : undefined;
  const hour = hourValue === undefined ? undefined : Number(hourValue);

  if (weekday === undefined || hour === undefined || Number.isNaN(hour)) {
    throw new VenueProfileServiceError('Unable to calculate venue statistics.', 409);
  }
  return { weekday, hour };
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

export async function getVenueStatistics(ownerId: string, venueProfileId: string) {
  const venueProfile = await getOwnedVenueProfile(ownerId, venueProfileId);
  const periodEnd = new Date();
  const periodStart = new Date(periodEnd.getTime() - STATISTICS_WINDOW_DAYS * DAY_IN_MILLISECONDS);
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
      select: { gameId: true, borrowedAt: true, returnedAt: true },
    }),
    prisma.venueReservation.findMany({
      where: {
        table: { venueProfileId },
        status: 'CONFIRMED',
        startAt: { gte: periodStart, lt: periodEnd },
      },
      select: { startAt: true },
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

  const weekdayCounts = new Map<number, number>(
    Array.from({ length: 7 }, (_, weekday): [number, number] => [weekday, 0])
  );
  const startHourCounts = new Map<number, number>();
  for (const reservation of reservations) {
    const { weekday, hour } = getLocalWeekdayAndHour(reservation.startAt, venueProfile.timeZone);
    weekdayCounts.set(weekday, (weekdayCounts.get(weekday) ?? 0) + 1);
    startHourCounts.set(hour, (startHourCounts.get(hour) ?? 0) + 1);
  }

  return {
    period: { startAt: periodStart, endAt: periodEnd },
    games: gameStatistics,
    reservations: {
      total: reservations.length,
      weekdays: [...weekdayCounts]
        .map(([weekday, count]) => ({ weekday, count }))
        .sort((left, right) => right.count - left.count || left.weekday - right.weekday),
      startHours: [...startHourCounts]
        .map(([hour, count]) => ({ hour, count }))
        .sort((left, right) => right.count - left.count || left.hour - right.hour),
    },
  };
}
