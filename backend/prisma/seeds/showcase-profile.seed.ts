import type { NotificationType } from '@prisma/client';
import { prisma } from '../../src/db.js';
import { SHOWCASE_BAZAAR_TITLES } from './bazaar.seed.js';
import { SHOWCASE_GROUP_NAMES } from './groups.seed.js';
import {
  ENRICHED_BGG,
  HONZA_WISHLIST_BGG_IDS,
  HOUR_MS,
  loadShowcaseGameCatalog,
  loadShowcaseUserMap,
  requireShowcaseUser,
  resolveShowcaseGame,
  SHOWCASE_OWNER_EMAIL,
} from './seed-helpers.js';
import { SHOWCASE_SESSION_CODES } from './sessions.seed.js';
import { SHOWCASE_TOURNAMENT_TITLES } from './tournaments.seed.js';
import { SECONDARY_VENUE_NAMES } from './venues.seed.js';

interface CollectionSpec {
  gameQuery: { bggId?: number; title?: string };
  isOwned: boolean;
  isFavorite: boolean;
  inWishlist: boolean;
  rating: number | null;
  notes: string | null;
}

const HONZA_COLLECTION: readonly CollectionSpec[] = [
  {
    gameQuery: { bggId: ENRICHED_BGG.BRASS_BIRMINGHAM },
    isOwned: true,
    isFavorite: true,
    inWishlist: false,
    rating: 10,
    notes: 'Moje absolutní jednička – s kovovými žetony Iron Clays nemá chybu.',
  },
  {
    gameQuery: { bggId: ENRICHED_BGG.ARK_NOVA },
    isOwned: true,
    isFavorite: true,
    inWishlist: false,
    rating: 9,
    notes: 'Skvělá variabilita karet i map, ideální na dlouhé víkendové partie.',
  },
  {
    gameQuery: { bggId: ENRICHED_BGG.DUNE_IMPERIUM },
    isOwned: true,
    isFavorite: true,
    inWishlist: false,
    rating: 10,
    notes: 'Nejnapínavější spojení deck-buildingu a worker-placementu.',
  },
  {
    gameQuery: { bggId: ENRICHED_BGG.DUNE_UPRISING },
    isOwned: true,
    isFavorite: true,
    inWishlist: false,
    rating: 9,
    notes: 'Píseční červi a špehové dodávají hře ještě ostřejší tempo.',
  },
  {
    gameQuery: { bggId: ENRICHED_BGG.TERRAFORMING_MARS },
    isOwned: true,
    isFavorite: true,
    inWishlist: false,
    rating: 9,
    notes: 'Klasika čtvrtečních večerů, povinně hrajeme s draftem.',
  },
  {
    gameQuery: { bggId: ENRICHED_BGG.THROUGH_THE_AGES },
    isOwned: true,
    isFavorite: false,
    inWishlist: false,
    rating: 9,
    notes: 'Nejlepší civilizační hra od Vládi Chvátila.',
  },
  {
    gameQuery: { bggId: ENRICHED_BGG.SCYTHE },
    isOwned: true,
    isFavorite: false,
    inWishlist: false,
    rating: 8,
    notes: 'Krásná produkce a dřevěný insert, teď nabízím v bazaru dál.',
  },
  {
    gameQuery: { bggId: ENRICHED_BGG.WINGSPAN },
    isOwned: true,
    isFavorite: false,
    inWishlist: false,
    rating: 8,
    notes: 'Výborná klidnější hra na nedělní odpoledne s kávou.',
  },
  {
    gameQuery: { bggId: ENRICHED_BGG.CASCADIA },
    isOwned: true,
    isFavorite: false,
    inWishlist: false,
    rating: 8,
    notes: 'Rychlý filler na rozehrání před těžkou eurohrou.',
  },
  {
    gameQuery: { title: 'Kostky' },
    isOwned: true,
    isFavorite: true,
    inWishlist: false,
    rating: 8,
    notes: 'Skvělá rychlovka v našem online pluginu Kostky KCD.',
  },
  {
    gameQuery: { title: 'Prší' },
    isOwned: true,
    isFavorite: false,
    inWishlist: false,
    rating: 7,
    notes: 'Nesmrtelná česká karetní klasika na večerní stoly.',
  },
  // Wishlist items aligned with HONZA_WISHLIST_BGG_IDS (triggers /api/bazaar/alerts)
  {
    gameQuery: { bggId: HONZA_WISHLIST_BGG_IDS[0] },
    isOwned: false,
    isFavorite: false,
    inWishlist: true,
    rating: 9,
    notes: 'Vyhlížím českou edici v bazaru – po první partii v Brně naprostá pecka!',
  },
  {
    gameQuery: { bggId: HONZA_WISHLIST_BGG_IDS[1] },
    isOwned: false,
    isFavorite: false,
    inWishlist: true,
    rating: 9,
    notes: 'Chceme rozjet vlastní kopii pro naši kampaňovou družinu.',
  },
  {
    gameQuery: { bggId: HONZA_WISHLIST_BGG_IDS[2] },
    isOwned: false,
    isFavorite: false,
    inWishlist: true,
    rating: null,
    notes: 'Na seznamu přání pro dlouhé zimní večery ve čtyřech.',
  },
  {
    gameQuery: { bggId: HONZA_WISHLIST_BGG_IDS[3] },
    isOwned: false,
    isFavorite: false,
    inWishlist: true,
    rating: 8,
    notes: 'Český dobrodružný hit, který chybí v naší domácí knihovně.',
  },
];

const PEER_COLLECTIONS: ReadonlyArray<{
  email: string;
  bggIds: readonly number[];
}> = [
  {
    email: 'klara@deskohry.cz',
    bggIds: [ENRICHED_BGG.DUNE_IMPERIUM, ENRICHED_BGG.GLOOMHAVEN, ENRICHED_BGG.SCYTHE, ENRICHED_BGG.AZUL],
  },
  {
    email: 'petra.novakova@hraci.cz',
    bggIds: [ENRICHED_BGG.ARK_NOVA, ENRICHED_BGG.WINGSPAN, ENRICHED_BGG.CASCADIA, ENRICHED_BGG.SETI],
  },
  {
    email: 'martin.cerny@hraci.cz',
    bggIds: [
      ENRICHED_BGG.BRASS_BIRMINGHAM,
      ENRICHED_BGG.TERRAFORMING_MARS,
      ENRICHED_BGG.DUNE_UPRISING,
      ENRICHED_BGG.THROUGH_THE_AGES,
    ],
  },
];

export async function seedShowcaseProfile(): Promise<void> {
  console.log('⭐ Seeding player collections (owned, favorites, wishlist) & showcase notifications...');

  const userMap = await loadShowcaseUserMap();
  const honza = requireShowcaseUser(userMap, SHOWCASE_OWNER_EMAIL);
  const gameCatalog = await loadShowcaseGameCatalog();

  // 1. Honza's personal shelf, favorites & wishlist
  for (let idx = 0; idx < HONZA_COLLECTION.length; idx++) {
    const item = HONZA_COLLECTION[idx]!;
    const game = resolveShowcaseGame(gameCatalog, item.gameQuery, idx);
    await prisma.userGameCollection.upsert({
      where: { userId_gameId: { userId: honza.id, gameId: game.id } },
      update: {
        isOwned: item.isOwned,
        isFavorite: item.isFavorite,
        inWishlist: item.inWishlist,
        rating: item.rating,
        notes: item.notes,
      },
      create: {
        userId: honza.id,
        gameId: game.id,
        isOwned: item.isOwned,
        isFavorite: item.isFavorite,
        inWishlist: item.inWishlist,
        rating: item.rating,
        notes: item.notes,
      },
    });
  }

  // 2. Peer collections
  for (const peerSpec of PEER_COLLECTIONS) {
    const peer = userMap.get(peerSpec.email);
    if (!peer) continue;
    for (let idx = 0; idx < peerSpec.bggIds.length; idx++) {
      const game = resolveShowcaseGame(gameCatalog, { bggId: peerSpec.bggIds[idx]! }, idx);
      await prisma.userGameCollection.upsert({
        where: { userId_gameId: { userId: peer.id, gameId: game.id } },
        update: { isOwned: true, isFavorite: idx < 2 },
        create: {
          userId: peer.id,
          gameId: game.id,
          isOwned: true,
          isFavorite: idx < 2,
          inWishlist: false,
          rating: 8 + (idx % 3),
        },
      });
    }
  }

  // 3. Curated NotificationBell entries for honza@kostky.cz pointing to real seeded entities
  const [scytheListing, brassSession, brnoSetiSession, brnoGroup, kostkyTournament, prsiTournament, turnajovyKlub, geekarnaVenue] =
    await Promise.all([
      prisma.bazaarListing.findFirst({
        where: { sellerId: honza.id, title: SHOWCASE_BAZAAR_TITLES.HONZA_SCYTHE },
        select: { id: true },
      }),
      prisma.gameSession.findUnique({
        where: { inviteCode: SHOWCASE_SESSION_CODES.HONZA_BRASS_OPEN },
        select: { id: true },
      }),
      prisma.gameSession.findUnique({
        where: { inviteCode: SHOWCASE_SESSION_CODES.BRNO_SETI_GROUP },
        select: { id: true },
      }),
      prisma.gameGroup.findFirst({
        where: { name: SHOWCASE_GROUP_NAMES.BRNO_EURO },
        select: { id: true },
      }),
      prisma.tournament.findFirst({
        where: { title: SHOWCASE_TOURNAMENT_TITLES.KOSTKY_CUP },
        select: { id: true },
      }),
      prisma.tournament.findFirst({
        where: { title: SHOWCASE_TOURNAMENT_TITLES.PRSI_WINTER_LEAGUE },
        select: { id: true },
      }),
      prisma.gameGroup.findFirst({
        where: { name: SHOWCASE_GROUP_NAMES.TURNAJOVY_KLUB },
        select: { id: true },
      }),
      prisma.venueProfile.findFirst({
        where: { name: SECONDARY_VENUE_NAMES.GEEKARNA },
        select: { id: true },
      }),
    ]);

  const now = Date.now();
  const notificationsSpec: Array<{
    type: NotificationType;
    title: string;
    message: string;
    hoursAgo: number;
    isRead: boolean;
    bazaarListingId?: string;
    sessionId?: string;
    groupId?: string;
    tournamentId?: string;
    venueProfileId?: string;
  }> = [
    {
      type: 'BAZAAR_MESSAGE_RECEIVED',
      title: 'Nová zpráva k inzerátu',
      message: 'klara_dice napsal/a k „Scythe – CZ edice + dřevěný insert“: Ahoj Honzo, je Scythe ještě volné?',
      hoursAgo: 1,
      isRead: false,
      ...(scytheListing ? { bazaarListingId: scytheListing.id } : {}),
    },
    {
      type: 'SESSION_PLAYER_JOINED',
      title: 'Nový hráč u vašeho stolu',
      message: 'petra_novakova se připojil/a k hernímu stolu „Čtvrteční Brass: Birmingham v Kostky & Káva“.',
      hoursAgo: 3,
      isRead: false,
      ...(brassSession ? { sessionId: brassSession.id } : {}),
    },
    {
      type: 'GROUP_SESSION_CREATED',
      title: `Nový herní stůl ve skupině ${SHOWCASE_GROUP_NAMES.BRNO_EURO}`,
      message: 'martin_cerny založil/a nový herní stůl „Brněnský čtvrtek: SETI – hledání mimozemského života“.',
      hoursAgo: 6,
      isRead: false,
      ...(brnoGroup ? { groupId: brnoGroup.id } : {}),
      ...(brnoSetiSession ? { sessionId: brnoSetiSession.id } : {}),
    },
    {
      type: 'VENUE_EMPLOYEE_INVITED',
      title: 'Pozvánka do týmu herny',
      message: `Herna „${SECONDARY_VENUE_NAMES.GEEKARNA}“ vás pozvala ke spolupráci v týmu obsluhy.`,
      hoursAgo: 12,
      isRead: false,
      ...(geekarnaVenue ? { venueProfileId: geekarnaVenue.id } : {}),
    },
    {
      type: 'TOURNAMENT_STARTED',
      title: 'Turnaj vstoupil do play-off',
      message: `Turnaj „${SHOWCASE_TOURNAMENT_TITLES.KOSTKY_CUP}“ přešel do vyřazovací části – čeká vás semifinále.`,
      hoursAgo: 28,
      isRead: true,
      ...(kostkyTournament ? { tournamentId: kostkyTournament.id } : {}),
    },
    {
      type: 'GROUP_TOURNAMENT_CREATED',
      title: `Nový turnaj ve skupině ${SHOWCASE_GROUP_NAMES.TURNAJOVY_KLUB}`,
      message: `Byl vyhlášen turnaj „${SHOWCASE_TOURNAMENT_TITLES.PRSI_WINTER_LEAGUE}“ (Prší).`,
      hoursAgo: 54,
      isRead: true,
      ...(turnajovyKlub ? { groupId: turnajovyKlub.id } : {}),
      ...(prsiTournament ? { tournamentId: prsiTournament.id } : {}),
    },
  ];

  let notifCreated = 0;
  for (const notif of notificationsSpec) {
    const existing = await prisma.notification.findFirst({
      where: { userId: honza.id, type: notif.type, title: notif.title },
      select: { id: true },
    });
    if (existing) continue;

    await prisma.notification.create({
      data: {
        userId: honza.id,
        type: notif.type,
        title: notif.title,
        message: notif.message,
        venueProfileId: notif.venueProfileId ?? null,
        groupId: notif.groupId ?? null,
        sessionId: notif.sessionId ?? null,
        tournamentId: notif.tournamentId ?? null,
        bazaarListingId: notif.bazaarListingId ?? null,
        readAt: notif.isRead ? new Date(now - (notif.hoursAgo - 1) * HOUR_MS) : null,
        createdAt: new Date(now - notif.hoursAgo * HOUR_MS),
      },
    });
    notifCreated += 1;
  }

  console.log(
    `✅ Collections (${HONZA_COLLECTION.length} Honza items) & notifications (${notifCreated} newly created) ready.\n`
  );
}

if (process.argv[1]?.endsWith('showcase-profile.seed.ts')) {
  seedShowcaseProfile()
    .catch((err) => {
      console.error('❌ Error seeding showcase profile data:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
