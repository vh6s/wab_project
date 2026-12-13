import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { prisma } from '../../src/db.js';

const OWNER_EMAIL = 'honza@kostky.cz';
const DEMO_VENUE_NAME = 'Kostky & Káva — Herna U Honzy';
const VENUE_TIME_ZONE = 'Europe/Prague';
const TARGET_CATALOG_SIZE = 1000;
const LOAN_PERIOD_DAYS = 7;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const DEMO_GUEST_USERS = [
  { email: 'petra.novakova@hraci.cz', username: 'petra_novakova', bio: 'Milovnice euroher a kooperativních deskovek.' },
  { email: 'tomas.svoboda@hraci.cz', username: 'tomas_svoboda', bio: 'Pravidelný návštěvník čtvrtečních herních večerů.' },
  { email: 'lucie.dvorakova@hraci.cz', username: 'lucie_dvorakova', bio: 'Sběratelka rodinných a párty her.' },
  { email: 'martin.cerny@hraci.cz', username: 'martin_cerny', bio: 'Fanoušek Duny, Marsu a dlouhých strategií.' },
  { email: 'tereza.prochazkova@hraci.cz', username: 'tereza_prochazkova', bio: 'Ráda zkouší novinky z půjčovny.' },
  { email: 'jakub.kucera@hraci.cz', username: 'jakub_kucera', bio: 'Organizuje víkendové herní party s přáteli.' },
  { email: 'eva.vesela@hraci.cz', username: 'eva_vesela', bio: 'Hraje nejraději Na křídlech, Kaskádii a Azul.' },
  { email: 'ondrej.horak@hraci.cz', username: 'ondrej_horak', bio: 'Soutěživý hráč karetních a deck-building her.' },
  { email: 'marketa.nemcova@hraci.cz', username: 'marketa_nemcova', bio: 'Páteční deskovky a výběrová káva.' },
  { email: 'filip.marek@hraci.cz', username: 'filip_marek', bio: 'Taktické a tematické hry pro 4–6 hráčů.' },
  { email: 'barbora.pokorna@hraci.cz', username: 'barbora_pokorna', bio: 'Často si půjčuje hry na víkend domů.' },
  { email: 'david.pospisil@hraci.cz', username: 'david_pospisil', bio: 'Herní nadšenec z Vinohrad.' },
  { email: 'kristyna.hajkova@hraci.cz', username: 'kristyna_hajkova', bio: 'Občasná návštěvnice víkendových večerů.' },
  { email: 'vojta.kral@hraci.cz', username: 'vojta_kral', bio: 'Přichází s partou na větší stoly.' },
  { email: 'anna.jelinkova@hraci.cz', username: 'anna_jelinkova', bio: 'Ráda objevuje nové karetní hry.' },
  { email: 'michal.ruzicka@hraci.cz', username: 'michal_ruzicka', bio: 'Hráč ekonomických a civilizačních her.' },
  { email: 'simona.benesova@hraci.cz', username: 'simona_benesova', bio: 'Hledá tipy na lehčí strategie pro dva.' },
  { email: 'radek.fiala@hraci.cz', username: 'radek_fiala', bio: 'Občasný výpůjčkář párty her na chatu.' },
] as const;

const OPENING_HOURS_SPEC = [
  { weekday: 0, isClosed: false, openTime: '12:00', closeTime: '21:00' },
  { weekday: 1, isClosed: false, openTime: '14:00', closeTime: '22:00' },
  { weekday: 2, isClosed: false, openTime: '14:00', closeTime: '22:00' },
  { weekday: 3, isClosed: false, openTime: '14:00', closeTime: '22:00' },
  { weekday: 4, isClosed: false, openTime: '14:00', closeTime: '22:00' },
  { weekday: 5, isClosed: false, openTime: '13:00', closeTime: '23:00' },
  { weekday: 6, isClosed: false, openTime: '11:00', closeTime: '23:00' },
] as const;

const TABLES_SPEC = [
  { name: 'Stůl 1 – Dvojka', capacity: 2 },
  { name: 'Stůl 2 – Katan', capacity: 4 },
  { name: 'Stůl 3 – Carcassonne', capacity: 4 },
  { name: 'Stůl 4 – Duna', capacity: 6 },
  { name: 'Stůl 5 – Ark Nova', capacity: 6 },
  { name: 'Stůl 6 – Velký sál', capacity: 8 },
] as const;

const RESERVATION_NOTES = [
  'Prosíme stůl u okna.',
  'Chceme si zahrát Dunu: Impérium.',
  'Oslava narozenin s přáteli.',
  'Začátečníci – uvítáme doporučení hry.',
  'Přijdeme přesně, máme s sebou i vlastní rozšíření.',
  'Rádi bychom si vyzkoušeli Brass: Birmingham.',
] as const;

interface SeededTable {
  id: string;
  name: string;
  capacity: number;
}

interface SeededVenueGame {
  gameId: string;
  copyCount: number;
}

interface TimeInterval {
  startMs: number;
  endMs: number;
}

/** Deterministic PRNG (Mulberry32) so seeded statistics stay realistic and reproducible. */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T>(items: ReadonlyArray<{ value: T; weight: number }>, rand: () => number): T {
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  let target = rand() * totalWeight;
  for (const item of items) {
    target -= item.weight;
    if (target <= 0) return item.value;
  }
  return items[items.length - 1]!.value;
}

function pickGuestId(guestIds: string[], rand: () => number): string {
  // First 12 guests are regulars (~82% of visits), remaining 6 are occasional visitors.
  const regularCount = Math.min(12, guestIds.length);
  if (rand() < 0.82) {
    return guestIds[Math.floor(rand() * regularCount)]!;
  }
  const occasionalPool = guestIds.slice(regularCount);
  if (occasionalPool.length === 0) return guestIds[0]!;
  return occasionalPool[Math.floor(rand() * occasionalPool.length)]!;
}

function getCopyCountForIndex(index: number, rand: () => number): number {
  // Keep top 4 hits at 2–3 copies so concurrent demand triggers copy-expansion recommendations.
  if (index === 0 || index === 2) return 2;
  if (index === 1 || index === 3) return 3;
  // Next popular titles: 3–7 copies (always strictly under 8).
  if (index < 20) return 3 + (index % 5);
  // Mid-tier titles: 2–6 copies.
  if (index < 120) return 2 + Math.floor(rand() * 5);
  // Long-tail catalog: 1–5 copies, weighted toward 1–3 copies.
  return pickWeighted(
    [
      { value: 1, weight: 40 },
      { value: 2, weight: 30 },
      { value: 3, weight: 16 },
      { value: 4, weight: 9 },
      { value: 5, weight: 5 },
    ],
    rand
  );
}

function getStartHoursForWeekday(weekday: number): Array<{ value: number; weight: number }> {
  if (weekday === 6) {
    return [
      { value: 12, weight: 9 },
      { value: 13, weight: 14 },
      { value: 14, weight: 17 },
      { value: 15, weight: 18 },
      { value: 16, weight: 16 },
      { value: 17, weight: 14 },
      { value: 18, weight: 12 },
    ];
  }
  if (weekday === 0) {
    return [
      { value: 13, weight: 16 },
      { value: 14, weight: 24 },
      { value: 15, weight: 24 },
      { value: 16, weight: 20 },
      { value: 17, weight: 16 },
    ];
  }
  if (weekday === 5) {
    return [
      { value: 14, weight: 8 },
      { value: 15, weight: 12 },
      { value: 16, weight: 18 },
      { value: 17, weight: 26 },
      { value: 18, weight: 22 },
      { value: 19, weight: 14 },
    ];
  }
  return [
    { value: 15, weight: 10 },
    { value: 16, weight: 19 },
    { value: 17, weight: 29 },
    { value: 18, weight: 26 },
    { value: 19, weight: 16 },
  ];
}

function getCloseHourForWeekday(weekday: number): number {
  if (weekday === 5 || weekday === 6) return 23;
  if (weekday === 0) return 21;
  return 22;
}

function getTargetBookingsForDay(weekday: number, daysAgo: number, rand: () => number): number {
  const weekdayBase: Record<number, number> = {
    0: 1.0,
    1: 0.4,
    2: 0.55,
    3: 0.85,
    4: 1.25,
    5: 1.9,
    6: 2.1,
  };
  // Gentle upward trend over the year so 30/90/365-day charts show organic growth.
  const growthMultiplier = daysAgo <= 90 ? 1.15 : daysAgo <= 180 ? 0.95 : 0.78;
  const expected = (weekdayBase[weekday] ?? 0.8) * growthMultiplier;
  const baseCount = Math.floor(expected);
  const fractional = expected - baseCount;
  const count = baseCount + (rand() < fractional ? 1 : 0);
  // Occasional extra busy evening on Fri/Sat.
  if ((weekday === 5 || weekday === 6) && rand() < 0.25) {
    return Math.min(count + 1, 4);
  }
  return count;
}

function pickPartySizeForCapacity(capacity: number, rand: () => number): number {
  if (capacity <= 2) return 2;
  if (capacity === 4) {
    return pickWeighted(
      [
        { value: 2, weight: 18 },
        { value: 3, weight: 32 },
        { value: 4, weight: 50 },
      ],
      rand
    );
  }
  if (capacity === 6) {
    return pickWeighted(
      [
        { value: 3, weight: 12 },
        { value: 4, weight: 34 },
        { value: 5, weight: 32 },
        { value: 6, weight: 22 },
      ],
      rand
    );
  }
  return pickWeighted(
    [
      { value: 5, weight: 20 },
      { value: 6, weight: 35 },
      { value: 7, weight: 25 },
      { value: 8, weight: 20 },
    ],
    rand
  );
}

function hasOverlap(intervals: TimeInterval[], startMs: number, endMs: number): boolean {
  return intervals.some((item) => item.startMs < endMs && startMs < item.endMs);
}

function countConcurrentLoans(
  intervals: TimeInterval[],
  startMs: number,
  endMs: number
): number {
  let maxConcurrent = 0;
  const points: Array<{ ts: number; delta: number }> = [
    { ts: startMs, delta: 1 },
    { ts: endMs, delta: -1 },
  ];
  for (const interval of intervals) {
    if (interval.startMs < endMs && startMs < interval.endMs) {
      points.push(
        { ts: Math.max(interval.startMs, startMs), delta: 1 },
        { ts: Math.min(interval.endMs, endMs), delta: -1 }
      );
    }
  }
  points.sort((a, b) => a.ts - b.ts || a.delta - b.delta);
  let active = 0;
  for (const point of points) {
    active += point.delta;
    if (active > maxConcurrent) maxConcurrent = active;
  }
  return maxConcurrent;
}

function buildReservationsData(
  tables: SeededTable[],
  guestIds: string[],
  now: Date,
  rand: () => number,
  timeZone: string = VENUE_TIME_ZONE
) {
  const occupiedByTable = new Map<string, TimeInterval[]>(tables.map((t) => [t.id, []]));
  const reservations: Array<{
    venueTableId: string;
    userId: string;
    startAt: Date;
    endAt: Date;
    partySize: number;
    note: string | null;
    status: 'CONFIRMED' | 'CANCELLED';
  }> = [];

  // Past 350 days + next 10 days for live schedule visibility.
  for (let dayOffset = -350; dayOffset <= 10; dayOffset++) {
    if (dayOffset === 0) continue;
    const referenceDate = new Date(now.getTime() + dayOffset * DAY_MS);
    const localDateStr = formatInTimeZone(referenceDate, timeZone, 'yyyy-MM-dd');
    const weekday = new Date(`${localDateStr}T12:00:00.000Z`).getUTCDay();
    const isFuture = dayOffset > 0;
    const targetBookings = isFuture
      ? weekday === 5 || weekday === 6
        ? 2
        : rand() < 0.65
          ? 1
          : 0
      : getTargetBookingsForDay(weekday, -dayOffset, rand);

    const closeHour = getCloseHourForWeekday(weekday);
    const hourWeights = getStartHoursForWeekday(weekday);

    for (let attempt = 0; attempt < targetBookings; attempt++) {
      const startHour = pickWeighted(hourWeights, rand);
      const maxDurationHours = Math.min(3, closeHour - startHour);
      if (maxDurationHours < 2) continue;
      const durationHours = maxDurationHours >= 3 && rand() < 0.45 ? 3 : 2;
      const hh = String(startHour).padStart(2, '0');
      const startAt = fromZonedTime(`${localDateStr}T${hh}:00:00`, timeZone);
      const endAt = new Date(startAt.getTime() + durationHours * HOUR_MS);

      if (!isFuture && startAt >= now) continue;
      if (isFuture && startAt <= now) continue;

      // Pick a free table for this slot.
      const tableOffset = Math.floor(rand() * tables.length);
      let chosenTable: SeededTable | null = null;
      for (let t = 0; t < tables.length; t++) {
        const candidate = tables[(tableOffset + t) % tables.length]!;
        const intervals = occupiedByTable.get(candidate.id)!;
        if (!hasOverlap(intervals, startAt.getTime(), endAt.getTime())) {
          chosenTable = candidate;
          break;
        }
      }
      if (!chosenTable) continue;

      const isCancelled = !isFuture && rand() < 0.12;
      if (!isCancelled) {
        occupiedByTable.get(chosenTable.id)!.push({
          startMs: startAt.getTime(),
          endMs: endAt.getTime(),
        });
      }

      reservations.push({
        venueTableId: chosenTable.id,
        userId: pickGuestId(guestIds, rand),
        startAt,
        endAt,
        partySize: pickPartySizeForCapacity(chosenTable.capacity, rand),
        note: rand() < 0.25 ? RESERVATION_NOTES[Math.floor(rand() * RESERVATION_NOTES.length)]! : null,
        status: isCancelled ? 'CANCELLED' : 'CONFIRMED',
      });
    }
  }

  return reservations;
}

function buildLoansData(
  venueProfileId: string,
  venueGames: SeededVenueGame[],
  guestIds: string[],
  now: Date,
  rand: () => number
) {
  const intervalsByGame = new Map<string, TimeInterval[]>();
  const loans: Array<{
    venueProfileId: string;
    gameId: string;
    userId: string;
    status: 'BORROWED' | 'RETURNED';
    borrowedAt: Date;
    dueAt: Date;
    returnedAt: Date | null;
  }> = [];

  const tryAddLoan = (
    game: SeededVenueGame,
    userId: string,
    borrowedAt: Date,
    dueAt: Date,
    returnedAt: Date | null
  ): boolean => {
    const existing = intervalsByGame.get(game.gameId) ?? [];
    const endMs = returnedAt ? returnedAt.getTime() : now.getTime() + 14 * DAY_MS;
    const peak = countConcurrentLoans(existing, borrowedAt.getTime(), endMs);
    if (peak > game.copyCount) return false;

    existing.push({ startMs: borrowedAt.getTime(), endMs });
    intervalsByGame.set(game.gameId, existing);
    loans.push({
      venueProfileId,
      gameId: game.gameId,
      userId,
      status: returnedAt ? 'RETURNED' : 'BORROWED',
      borrowedAt,
      dueAt,
      returnedAt,
    });
    return true;
  };

  // 1. Guarantee full-copy concurrent waves on top 3 games in the last 20 days
  //    so "Doporučené doplnění kopií" is populated across 30/90/365-day windows.
  const saturatedGames = venueGames.slice(0, Math.min(3, venueGames.length));
  saturatedGames.forEach((game, idx) => {
    const waveStartDaysAgo = 14 + idx * 3;
    for (let copy = 0; copy < game.copyCount; copy++) {
      const borrowedAt = new Date(now.getTime() - (waveStartDaysAgo - copy * 0.25) * DAY_MS);
      const dueAt = new Date(borrowedAt.getTime() + LOAN_PERIOD_DAYS * DAY_MS);
      const returnedAt = new Date(borrowedAt.getTime() + (4 + (copy % 3)) * DAY_MS);
      const guestId = guestIds[(idx * 3 + copy) % guestIds.length]!;
      tryAddLoan(game, guestId, borrowedAt, dueAt, returnedAt);
    }
  });

  // 2. Historical returned loans across the top 30 games over the past 340 days.
  const popularPool = venueGames.slice(0, Math.min(30, venueGames.length));
  const weightedGames = popularPool.map((game, index) => ({
    value: game,
    weight: index < 5 ? 12 - index : index < 12 ? 5 : 2,
  }));

  for (let i = 0; i < 120; i++) {
    const game = pickWeighted(weightedGames, rand);
    // Weight ~45% within last 90 days, ~55% across days 91..340.
    const daysAgo =
      rand() < 0.45
        ? 8 + Math.floor(rand() * 80)
        : 90 + Math.floor(rand() * 250);
    const borrowedAt = new Date(now.getTime() - daysAgo * DAY_MS - Math.floor(rand() * 8) * HOUR_MS);
    const dueAt = new Date(borrowedAt.getTime() + LOAN_PERIOD_DAYS * DAY_MS);
    const isLateReturn = rand() < 0.16;
    const heldDays = isLateReturn
      ? LOAN_PERIOD_DAYS + 1 + Math.floor(rand() * 3)
      : 2 + Math.floor(rand() * (LOAN_PERIOD_DAYS - 1));
    const returnedAt = new Date(borrowedAt.getTime() + heldDays * DAY_MS);
    if (returnedAt >= now) continue;

    tryAddLoan(game, pickGuestId(guestIds, rand), borrowedAt, dueAt, returnedAt);
  }

  // 3. Currently active (on-time) loans.
  const activeCandidates = venueGames.slice(0, Math.min(12, venueGames.length));
  for (let i = 0; i < 6 && i < activeCandidates.length; i++) {
    const game = activeCandidates[i]!;
    const borrowedDaysAgo = 1 + (i % 5);
    const borrowedAt = new Date(now.getTime() - borrowedDaysAgo * DAY_MS);
    const dueAt = new Date(borrowedAt.getTime() + LOAN_PERIOD_DAYS * DAY_MS);
    const guestId = guestIds[(i + 2) % guestIds.length]!;
    tryAddLoan(game, guestId, borrowedAt, dueAt, null);
  }

  // 4. Currently overdue loans (2 items for realistic operational alerts).
  const overdueCandidates = venueGames.slice(4, Math.min(10, venueGames.length));
  for (let i = 0; i < 2 && i < overdueCandidates.length; i++) {
    const game = overdueCandidates[i]!;
    const borrowedDaysAgo = 10 + i * 3;
    const borrowedAt = new Date(now.getTime() - borrowedDaysAgo * DAY_MS);
    const dueAt = new Date(borrowedAt.getTime() + LOAN_PERIOD_DAYS * DAY_MS);
    const guestId = guestIds[(i + 9) % guestIds.length]!;
    tryAddLoan(game, guestId, borrowedAt, dueAt, null);
  }

  return loans;
}

export interface SeedVenueOperationalOptions {
  timeZone?: string;
  targetCatalogSize?: number;
  randomSeed?: number;
  preserveOpeningHours?: boolean;
}

async function ensureDemoGuestIds(): Promise<string[]> {
  const userRole = await prisma.role.upsert({
    where: { name: 'USER' },
    update: {},
    create: { name: 'USER' },
  });

  const guestIds: string[] = [];
  for (const guest of DEMO_GUEST_USERS) {
    const user = await prisma.user.upsert({
      where: { email: guest.email },
      update: { bio: guest.bio },
      create: {
        email: guest.email,
        username: guest.username,
        passwordHash: null,
        roleId: userRole.id,
        bio: guest.bio,
      },
      select: { id: true },
    });
    guestIds.push(user.id);
  }
  return guestIds;
}

/** Populates opening hours, tables, catalog games, reservations, and loans for a venue. */
export async function seedVenueOperationalData(
  venueId: string,
  options: SeedVenueOperationalOptions = {}
): Promise<void> {
  const timeZone = options.timeZone ?? VENUE_TIME_ZONE;
  const targetCatalogSize = options.targetCatalogSize ?? TARGET_CATALOG_SIZE;
  const rand = createSeededRandom(options.randomSeed ?? 20261211);
  const now = new Date();

  const guestIds = await ensureDemoGuestIds();
  console.log(`  ✓ ${guestIds.length} demo guest accounts ready`);

  for (const hours of OPENING_HOURS_SPEC) {
    await prisma.venueOpeningHours.upsert({
      where: { venueProfileId_weekday: { venueProfileId: venueId, weekday: hours.weekday } },
      update: options.preserveOpeningHours
        ? {}
        : { isClosed: hours.isClosed, openTime: hours.openTime, closeTime: hours.closeTime },
      create: {
        venueProfileId: venueId,
        weekday: hours.weekday,
        isClosed: hours.isClosed,
        openTime: hours.openTime,
        closeTime: hours.closeTime,
      },
    });
  }

  const tables: SeededTable[] = [];
  for (const spec of TABLES_SPEC) {
    const table = await prisma.venueTable.upsert({
      where: { venueProfileId_name: { venueProfileId: venueId, name: spec.name } },
      update: { capacity: spec.capacity, isActive: true },
      create: {
        venueProfileId: venueId,
        name: spec.name,
        capacity: spec.capacity,
        isActive: true,
      },
      select: { id: true, name: true, capacity: true },
    });
    tables.push(table);
  }
  console.log(`  ✓ ${tables.length} tables & opening hours ready`);

  const existingVenueGames = await prisma.venueProfileGame.findMany({
    where: { venueProfileId: venueId },
    select: { id: true, gameId: true, availableToRent: true, copyCount: true },
  });

  const existingGameIds = new Set(existingVenueGames.map((g) => g.gameId));
  for (const existingGame of existingVenueGames) {
    if (!existingGame.availableToRent || existingGame.copyCount < 2) {
      await prisma.venueProfileGame.update({
        where: { id: existingGame.id },
        data: { availableToRent: true, copyCount: Math.max(2, existingGame.copyCount) },
      });
    }
  }

  const catalogGames = await prisma.game.findMany({
    select: { id: true },
    orderBy: [
      { bggRank: { sort: 'asc', nulls: 'last' } },
      { usersRated: 'desc' },
      { title: 'asc' },
    ],
    take: targetCatalogSize,
  });

  const missingGames = catalogGames.filter((g) => !existingGameIds.has(g.id));
  if (existingVenueGames.length === 0 && catalogGames.length === 0) {
    console.warn('  ⚠️ No games found in catalog. Run games seed first to populate venue catalog.');
    return;
  }

  const combinedGameIds = [
    ...existingVenueGames.map((g) => g.gameId),
    ...missingGames.map((g) => g.id),
  ];
  const venueGamesSpec: SeededVenueGame[] = combinedGameIds.map((gameId, index) => {
    const existing = existingVenueGames.find((g) => g.gameId === gameId);
    return {
      gameId,
      copyCount: existing ? Math.max(2, existing.copyCount) : getCopyCountForIndex(index, rand),
    };
  });

  const newGamesSpec = venueGamesSpec.filter((g) => !existingGameIds.has(g.gameId));
  const insertedGames = await prisma.venueProfileGame.createMany({
    data: newGamesSpec.map(({ gameId, copyCount }) => ({
      venueProfileId: venueId,
      gameId,
      availableToPlay: true,
      availableToRent: true,
      copyCount,
    })),
    skipDuplicates: true,
  });
  console.log(
    `  ✓ Venue catalog ready: ${venueGamesSpec.length} games (${insertedGames.count} newly added)`
  );

  const existingReservationCount = await prisma.venueReservation.count({
    where: { table: { venueProfileId: venueId } },
  });
  if (existingReservationCount === 0) {
    const reservationsData = buildReservationsData(tables, guestIds, now, rand, timeZone);
    const createdReservations = await prisma.venueReservation.createMany({ data: reservationsData });
    console.log(
      `  ✓ Seeded ${createdReservations.count} reservations across the past 350 days & upcoming week`
    );
  } else {
    console.log(`  • Skipping reservations seed (${existingReservationCount} already exist for this venue)`);
  }

  const existingLoanCount = await prisma.venueGameLoan.count({
    where: { venueProfileId: venueId },
  });
  if (existingLoanCount === 0) {
    const loansData = buildLoansData(venueId, venueGamesSpec, guestIds, now, rand);
    const createdLoans = await prisma.venueGameLoan.createMany({ data: loansData });
    console.log(`  ✓ Seeded ${createdLoans.count} game loans (returned, active & overdue)`);
  } else {
    console.log(`  • Skipping loans seed (${existingLoanCount} already exist for this venue)`);
  }
}

export async function seedVenueDemoData(): Promise<void> {
  console.log('🏠 Seeding demo venue, 1,000 catalog games, reservations & loans for statistics...');

  const owner = await prisma.user.findUnique({
    where: { email: OWNER_EMAIL },
    select: { id: true, email: true, username: true },
  });
  if (!owner) {
    throw new Error(`Owner user "${OWNER_EMAIL}" not found. Run dev-users seed first!`);
  }

  const now = new Date();
  const publishedAt = new Date(now.getTime() - 400 * DAY_MS);
  let venue = await prisma.venueProfile.findFirst({
    where: { ownerId: owner.id, name: DEMO_VENUE_NAME },
    select: { id: true, name: true },
  });

  if (!venue) {
    venue = await prisma.venueProfile.create({
      data: {
        ownerId: owner.id,
        name: DEMO_VENUE_NAME,
        description:
          'Útulná deskoherní kavárna na Vinohradech s výběrem tisícovky moderních deskovek k hraní na místě i k zapůjčení domů. Šest prostorných stolů, výběrová káva a přátelská obsluha.',
        address: 'Francouzská 42, Vinohrady',
        city: 'Praha',
        latitude: 50.0725,
        longitude: 14.4426,
        contactEmail: OWNER_EMAIL,
        phone: '+420 777 412 890',
        website: 'https://kostkyakava.cz',
        timeZone: VENUE_TIME_ZONE,
        status: 'PUBLISHED',
        publishedAt,
      },
      select: { id: true, name: true },
    });
    console.log(`  ✓ Created venue "${venue.name}" for ${owner.email}`);
  } else {
    console.log(`  ✓ Venue "${venue.name}" already exists for ${owner.email}`);
  }

  await seedVenueOperationalData(venue.id, {
    timeZone: VENUE_TIME_ZONE,
    targetCatalogSize: TARGET_CATALOG_SIZE,
    randomSeed: 20261211,
  });

  console.log('✅ Demo venue statistics data ready!\n');
}

// Allow direct execution: npx tsx prisma/seeds/venue-stats.seed.ts
if (process.argv[1]?.endsWith('venue-stats.seed.ts')) {
  seedVenueDemoData()
    .catch((err) => {
      console.error('❌ Error seeding demo venue data:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
