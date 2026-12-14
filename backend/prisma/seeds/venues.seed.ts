import { prisma } from '../../src/db.js';
import {
  buildZonedDate,
  DAY_MS,
  DEFAULT_TIME_ZONE,
  ENRICHED_BGG,
  HOUR_MS,
  loadShowcaseGameCatalog,
  loadShowcaseUserMap,
  requireShowcaseUser,
  resolveShowcaseGame,
  SHOWCASE_OWNER_EMAIL,
} from './seed-helpers.js';

export const SECONDARY_VENUE_NAMES = {
  BOHEMIA: 'Bohemia Boards & Brews',
  GEEKARNA: 'Geekárna Praha',
  MEEPLE_BRNO: 'Meeple Bar Brno',
  DRACI_OSTRAVA: 'Dračí Doupě Ostrava',
  POD_VEZI_PLZEN: 'Herna Pod Věží',
  DESKOHRANI_OLOMOUC: 'Klub Deskohraní Olomouc',
  KAFE_LIBEREC: 'Kafe & Karty Liberec',
} as const;

interface SecondaryVenueSpec {
  name: string;
  ownerEmail: string;
  description: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  contactEmail: string;
  phone: string;
  website?: string;
  catalogSize: number;
  availableToPlay: boolean;
  availableToRent: boolean;
  tables: ReadonlyArray<{ name: string; capacity: number }>;
  publishedDaysAgo: number;
  honzaEmployeeStatus?: 'ACTIVE' | 'INVITED';
  honzaReservation?: {
    dayOffset: number;
    startHour: number;
    durationHours: number;
    partySize: number;
    note: string;
  };
  honzaLoan?: {
    bggId: number;
    borrowedDaysAgo: number;
    dueInDays: number;
  };
  guestReservations?: ReadonlyArray<{
    guestEmail: string;
    dayOffset: number;
    startHour: number;
    durationHours: number;
    partySize: number;
    tableIndex: number;
  }>;
}

const STANDARD_OPENING_HOURS = [
  { weekday: 0, isClosed: false, openTime: '12:00', closeTime: '21:00' },
  { weekday: 1, isClosed: false, openTime: '14:00', closeTime: '22:00' },
  { weekday: 2, isClosed: false, openTime: '14:00', closeTime: '22:00' },
  { weekday: 3, isClosed: false, openTime: '14:00', closeTime: '22:00' },
  { weekday: 4, isClosed: false, openTime: '14:00', closeTime: '22:00' },
  { weekday: 5, isClosed: false, openTime: '13:00', closeTime: '23:00' },
  { weekday: 6, isClosed: false, openTime: '11:00', closeTime: '23:00' },
] as const;

const SECONDARY_VENUES: readonly SecondaryVenueSpec[] = [
  {
    name: SECONDARY_VENUE_NAMES.BOHEMIA,
    ownerEmail: 'info@bohemia-boards.cz',
    description:
      'Stylová deskoherní kavárna ve Vršovicích s řemeslnými pivy, výběrem moderních strategií i rodinných her a možností půjčení her domů.',
    address: 'Krymská 18, Vršovice',
    city: 'Praha',
    latitude: 50.0712,
    longitude: 14.4518,
    contactEmail: 'info@bohemia-boards.cz',
    phone: '+420 775 210 340',
    website: 'https://bohemia-boards.cz',
    catalogSize: 40,
    availableToPlay: true,
    availableToRent: true,
    tables: [
      { name: 'Stůl Vršovice 1', capacity: 4 },
      { name: 'Stůl Vršovice 2', capacity: 4 },
      { name: 'Velký stůl u baru', capacity: 6 },
      { name: 'Salonek pro kampaně', capacity: 8 },
    ],
    publishedDaysAgo: 280,
    honzaEmployeeStatus: 'ACTIVE',
    honzaReservation: {
      dayOffset: 3,
      startHour: 18,
      durationHours: 2,
      partySize: 4,
      note: 'Večerní partie Duny s partou ze skupiny.',
    },
    honzaLoan: {
      bggId: ENRICHED_BGG.WINGSPAN,
      borrowedDaysAgo: 2,
      dueInDays: 5,
    },
    guestReservations: [
      { guestEmail: 'klara@deskohry.cz', dayOffset: 2, startHour: 17, durationHours: 2, partySize: 4, tableIndex: 0 },
      { guestEmail: 'martin.cerny@hraci.cz', dayOffset: 4, startHour: 18, durationHours: 3, partySize: 5, tableIndex: 2 },
    ],
  },
  {
    name: SECONDARY_VENUE_NAMES.GEEKARNA,
    ownerEmail: 'kontakt@geekarna.cz',
    description:
      'Komunitní herní prostor na Smíchově zaměřený na turnaje, fantasy a sci-fi deskovky i pravidelné otevřené herní večery.',
    address: 'Štefánikova 24, Smíchov',
    city: 'Praha',
    latitude: 50.0759,
    longitude: 14.4038,
    contactEmail: 'kontakt@geekarna.cz',
    phone: '+420 731 845 920',
    website: 'https://geekarna.cz',
    catalogSize: 35,
    availableToPlay: true,
    availableToRent: true,
    tables: [
      { name: 'Turnajový stůl A', capacity: 4 },
      { name: 'Turnajový stůl B', capacity: 4 },
      { name: 'Aréna 6', capacity: 6 },
      { name: 'Klidný koutek', capacity: 2 },
    ],
    publishedDaysAgo: 240,
    honzaEmployeeStatus: 'INVITED',
    honzaReservation: {
      dayOffset: 6,
      startHour: 17,
      durationHours: 3,
      partySize: 4,
      note: 'Trénink před víkendovým turnajem.',
    },
    honzaLoan: {
      bggId: ENRICHED_BGG.CASCADIA,
      borrowedDaysAgo: 3,
      dueInDays: 4,
    },
    guestReservations: [
      { guestEmail: 'tomas.svoboda@hraci.cz', dayOffset: 2, startHour: 18, durationHours: 2, partySize: 3, tableIndex: 1 },
    ],
  },
  {
    name: SECONDARY_VENUE_NAMES.MEEPLE_BRNO,
    ownerEmail: 'martin.cerny@hraci.cz',
    description:
      'Brněnský deskoherní bar na Veveří. Pravidelné čtvrteční ligy těžkých euroher, široká půjčovna a přátelská obsluha.',
    address: 'Veveří 31',
    city: 'Brno',
    latitude: 49.2016,
    longitude: 16.5998,
    contactEmail: 'rezervace@meeplebar.cz',
    phone: '+420 604 319 512',
    website: 'https://meeplebar.cz',
    catalogSize: 30,
    availableToPlay: true,
    availableToRent: true,
    tables: [
      { name: 'Euro stůl 1', capacity: 4 },
      { name: 'Euro stůl 2', capacity: 4 },
      { name: 'Párty stůl', capacity: 6 },
      { name: 'Kampaňový box', capacity: 6 },
    ],
    publishedDaysAgo: 210,
    guestReservations: [
      { guestEmail: 'petra.novakova@hraci.cz', dayOffset: 3, startHour: 17, durationHours: 3, partySize: 4, tableIndex: 0 },
      { guestEmail: 'filip.marek@hraci.cz', dayOffset: 5, startHour: 18, durationHours: 2, partySize: 5, tableIndex: 2 },
    ],
  },
  {
    name: SECONDARY_VENUE_NAMES.DRACI_OSTRAVA,
    ownerEmail: 'jakub.kucera@hraci.cz',
    description:
      'Ostravská herna a klubovna pro fanoušky strategických, kooperativních i karetních her s vlastní půjčovnou novinek.',
    address: 'Stodolní 14',
    city: 'Ostrava',
    latitude: 49.8359,
    longitude: 18.2825,
    contactEmail: 'info@dracidoupe-ostrava.cz',
    phone: '+420 728 602 119',
    catalogSize: 25,
    availableToPlay: true,
    availableToRent: true,
    tables: [
      { name: 'Stůl Sever', capacity: 4 },
      { name: 'Stůl Jih', capacity: 4 },
      { name: 'Dračí stůl', capacity: 6 },
    ],
    publishedDaysAgo: 180,
  },
  {
    name: SECONDARY_VENUE_NAMES.POD_VEZI_PLZEN,
    ownerEmail: 'filip.marek@hraci.cz',
    description:
      'Příjemná plzeňská deskoherna v centru města s dobrým výběrem rodinných i pokročilých her k zahrání u stolu i na doma.',
    address: 'Bezručova 9',
    city: 'Plzeň',
    latitude: 49.746,
    longitude: 13.3742,
    contactEmail: 'herna@podvezi.cz',
    phone: '+420 608 441 720',
    catalogSize: 25,
    availableToPlay: true,
    availableToRent: true,
    tables: [
      { name: 'Stůl u věže 1', capacity: 4 },
      { name: 'Stůl u věže 2', capacity: 4 },
      { name: 'Rodinný stůl', capacity: 6 },
    ],
    publishedDaysAgo: 150,
  },
  {
    name: SECONDARY_VENUE_NAMES.DESKOHRANI_OLOMOUC,
    ownerEmail: 'eva.vesela@hraci.cz',
    description:
      'Olomoucký herní klub na Dolním náměstí s důrazem na společné hraní na místě a pravidelné výukové večery pro začátečníky.',
    address: 'Dolní náměstí 22',
    city: 'Olomouc',
    latitude: 49.5919,
    longitude: 17.2517,
    contactEmail: 'klub@deskohrani-olomouc.cz',
    phone: '+420 739 112 884',
    catalogSize: 20,
    availableToPlay: true,
    availableToRent: false,
    tables: [
      { name: 'Klubový stůl 1', capacity: 4 },
      { name: 'Klubový stůl 2', capacity: 4 },
      { name: 'Velký klubový stůl', capacity: 6 },
    ],
    publishedDaysAgo: 120,
  },
  {
    name: SECONDARY_VENUE_NAMES.KAFE_LIBEREC,
    ownerEmail: 'ondrej.horak@hraci.cz',
    description:
      'Specializovaná deskoherní půjčovna a kavárna s výdejním okénkem v Liberci — půjčte si moderní deskovky na víkend domů nebo na hory.',
    address: 'Pražská 15',
    city: 'Liberec',
    latitude: 50.7695,
    longitude: 15.0568,
    contactEmail: 'pujcovna@kafeakarty.cz',
    phone: '+420 774 903 215',
    catalogSize: 20,
    availableToPlay: false,
    availableToRent: true,
    tables: [],
    publishedDaysAgo: 90,
  },
];

export async function seedOtherVenues(): Promise<void> {
  console.log('🏪 Seeding additional published Czech venues & Honza cross-venue activity...');

  const userMap = await loadShowcaseUserMap();
  const honza = requireShowcaseUser(userMap, SHOWCASE_OWNER_EMAIL);
  const gameCatalog = await loadShowcaseGameCatalog();

  const extraCatalogGames = await prisma.game.findMany({
    select: { id: true },
    orderBy: [
      { bggRank: { sort: 'asc', nulls: 'last' } },
      { usersRated: 'desc' },
      { title: 'asc' },
    ],
    take: 60,
  });

  const orderedGameIds = Array.from(
    new Set([...gameCatalog.withImages.map((g) => g.id), ...extraCatalogGames.map((g) => g.id)])
  );

  const now = new Date();

  for (const spec of SECONDARY_VENUES) {
    const owner = requireShowcaseUser(userMap, spec.ownerEmail);
    const existing = await prisma.venueProfile.findFirst({
      where: { ownerId: owner.id, name: spec.name },
      select: { id: true },
    });

    const venueData = {
      description: spec.description,
      address: spec.address,
      city: spec.city,
      latitude: spec.latitude,
      longitude: spec.longitude,
      contactEmail: spec.contactEmail,
      phone: spec.phone,
      website: spec.website ?? null,
      timeZone: DEFAULT_TIME_ZONE,
      status: 'PUBLISHED' as const,
      publishedAt: new Date(now.getTime() - spec.publishedDaysAgo * DAY_MS),
    };

    const venue = existing
      ? await prisma.venueProfile.update({
          where: { id: existing.id },
          data: venueData,
          select: { id: true, name: true },
        })
      : await prisma.venueProfile.create({
          data: {
            name: spec.name,
            ownerId: owner.id,
            ...venueData,
          },
          select: { id: true, name: true },
        });

    for (const hours of STANDARD_OPENING_HOURS) {
      await prisma.venueOpeningHours.upsert({
        where: { venueProfileId_weekday: { venueProfileId: venue.id, weekday: hours.weekday } },
        update: {},
        create: {
          venueProfileId: venue.id,
          weekday: hours.weekday,
          isClosed: hours.isClosed,
          openTime: hours.openTime,
          closeTime: hours.closeTime,
        },
      });
    }

    const tables: Array<{ id: string; capacity: number }> = [];
    for (const tableSpec of spec.tables) {
      const table = await prisma.venueTable.upsert({
        where: { venueProfileId_name: { venueProfileId: venue.id, name: tableSpec.name } },
        update: { capacity: tableSpec.capacity, isActive: true },
        create: {
          venueProfileId: venue.id,
          name: tableSpec.name,
          capacity: tableSpec.capacity,
          isActive: true,
        },
        select: { id: true, capacity: true },
      });
      tables.push(table);
    }

    const sliceIds = orderedGameIds.slice(0, spec.catalogSize);
    await prisma.venueProfileGame.createMany({
      data: sliceIds.map((gameId, idx) => ({
        venueProfileId: venue.id,
        gameId,
        availableToPlay: spec.availableToPlay,
        availableToRent: spec.availableToRent,
        copyCount: spec.availableToRent ? (idx < 10 ? 3 : 2) : 1,
      })),
      skipDuplicates: true,
    });

    if (spec.honzaEmployeeStatus && owner.id !== honza.id) {
      await prisma.venueProfileEmployee.upsert({
        where: { venueProfileId_userId: { venueProfileId: venue.id, userId: honza.id } },
        update: {},
        create: {
          venueProfileId: venue.id,
          userId: honza.id,
          status: spec.honzaEmployeeStatus,
          invitedAt: new Date(now.getTime() - (spec.honzaEmployeeStatus === 'ACTIVE' ? 92 : 1) * DAY_MS),
          acceptedAt:
            spec.honzaEmployeeStatus === 'ACTIVE'
              ? new Date(now.getTime() - 90 * DAY_MS)
              : null,
        },
      });
    }

    if (spec.honzaReservation && tables.length > 0) {
      const existingHonzaRes = await prisma.venueReservation.findFirst({
        where: {
          userId: honza.id,
          table: { venueProfileId: venue.id },
          note: spec.honzaReservation.note,
        },
        select: { id: true },
      });

      if (!existingHonzaRes) {
        const startAt = buildZonedDate(spec.honzaReservation.dayOffset, spec.honzaReservation.startHour);
        const endAt = new Date(startAt.getTime() + spec.honzaReservation.durationHours * HOUR_MS);
        const targetTable = tables[0]!;
        await prisma.venueReservation.create({
          data: {
            venueTableId: targetTable.id,
            userId: honza.id,
            startAt,
            endAt,
            partySize: Math.min(spec.honzaReservation.partySize, targetTable.capacity),
            note: spec.honzaReservation.note,
            status: 'CONFIRMED',
          },
        });
      }
    }

    if (spec.guestReservations && tables.length > 0) {
      const nonHonzaResCount = await prisma.venueReservation.count({
        where: {
          table: { venueProfileId: venue.id },
          userId: { not: honza.id },
        },
      });

      if (nonHonzaResCount === 0) {
        for (const resSpec of spec.guestReservations) {
          const guest = userMap.get(resSpec.guestEmail);
          const table = tables[resSpec.tableIndex % tables.length];
          if (!guest || !table) continue;
          const startAt = buildZonedDate(resSpec.dayOffset, resSpec.startHour);
          const endAt = new Date(startAt.getTime() + resSpec.durationHours * HOUR_MS);
          await prisma.venueReservation.create({
            data: {
              venueTableId: table.id,
              userId: guest.id,
              startAt,
              endAt,
              partySize: Math.min(resSpec.partySize, table.capacity),
              status: 'CONFIRMED',
            },
          });
        }
      }
    }

    if (spec.honzaLoan && spec.availableToRent) {
      const loanGame = resolveShowcaseGame(gameCatalog, { bggId: spec.honzaLoan.bggId });
      await prisma.venueProfileGame.upsert({
        where: { venueProfileId_gameId: { venueProfileId: venue.id, gameId: loanGame.id } },
        update: { availableToRent: true, copyCount: 3 },
        create: {
          venueProfileId: venue.id,
          gameId: loanGame.id,
          availableToPlay: spec.availableToPlay,
          availableToRent: true,
          copyCount: 3,
        },
      });

      const existingHonzaLoan = await prisma.venueGameLoan.findFirst({
        where: {
          venueProfileId: venue.id,
          gameId: loanGame.id,
          userId: honza.id,
          status: 'BORROWED',
        },
        select: { id: true },
      });

      if (!existingHonzaLoan) {
        await prisma.venueGameLoan.create({
          data: {
            venueProfileId: venue.id,
            gameId: loanGame.id,
            userId: honza.id,
            status: 'BORROWED',
            borrowedAt: new Date(now.getTime() - spec.honzaLoan.borrowedDaysAgo * DAY_MS),
            dueAt: new Date(now.getTime() + spec.honzaLoan.dueInDays * DAY_MS),
            returnedAt: null,
          },
        });
      }
    }

    console.log(
      `  ✓ Venue ready: ${venue.name} (${spec.city}) — ${tables.length} tables, ${sliceIds.length} games`
    );
  }

  console.log(`✅ ${SECONDARY_VENUES.length} additional Czech venues seeded successfully.\n`);
}

if (process.argv[1]?.endsWith('venues.seed.ts')) {
  seedOtherVenues()
    .catch((err) => {
      console.error('❌ Error seeding venues:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
