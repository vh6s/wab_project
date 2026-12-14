import type { ListingCondition, ListingStatus } from '@prisma/client';
import { prisma } from '../../src/db.js';
import {
  DAY_MS,
  ENRICHED_BGG,
  HOUR_MS,
  loadShowcaseGameCatalog,
  loadShowcaseUserMap,
  requireShowcaseUser,
  resolveShowcaseGame,
  SHOWCASE_OWNER_EMAIL,
} from './seed-helpers.js';

export const SHOWCASE_BAZAAR_TITLES = {
  HONZA_SCYTHE: 'Scythe – CZ edice + dřevěný insert',
  HONZA_TTR: 'Jízdenky, prosím! Evropa (Ticket to Ride)',
  PETRA_SETI: 'SETI: Search for Extraterrestrial Intelligence (CZ)',
} as const;

interface SeedBazaarSpec {
  title: string;
  description: string;
  price: number;
  city: string;
  condition: ListingCondition;
  status: ListingStatus;
  gameQuery: { bggId?: number; title?: string };
  sellerEmail: string;
  createdDaysAgo: number;
  conversation?: {
    buyerEmail: string;
    messages: ReadonlyArray<{ fromBuyer: boolean; content: string }>;
  };
}

const BAZAAR_LISTINGS: readonly SeedBazaarSpec[] = [
  // --- Honza's own listings (4 ACTIVE + 1 SOLD) ---
  {
    title: SHOWCASE_BAZAAR_TITLES.HONZA_SCYTHE,
    description:
      'Kompletní česká edice Scythe s laserově vyřezávaným dřevěným insertem a obalenými kartami setkání. Hráno pouze 4×, stav jako nová. Osobní předání v Praze na Vinohradech nebo Zásilkovna.',
    price: 1650,
    city: 'Praha',
    condition: 'LIKE_NEW',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.SCYTHE },
    sellerEmail: SHOWCASE_OWNER_EMAIL,
    createdDaysAgo: 2,
    conversation: {
      buyerEmail: 'klara@deskohry.cz',
      messages: [
        {
          fromBuyer: true,
          content: 'Ahoj Honzo, je Scythe ještě volné? Šlo by si hru vyzvednout zítra večer v Kostky & Káva?',
        },
        {
          fromBuyer: true,
          content: 'Případně můžu vzít hotovost nebo poslat QR platbou na místě.',
        },
      ],
    },
  },
  {
    title: SHOWCASE_BAZAAR_TITLES.HONZA_TTR,
    description:
      'Oblíbená rodinná železniční hra Jízdenky, prosím! Evropa. Kompletní obsah, všechny vagonky i náhradní kusy v pořádku, krabice má jen drobné oděrky na rozích.',
    price: 790,
    city: 'Praha',
    condition: 'GOOD',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.TICKET_TO_RIDE_EUROPE },
    sellerEmail: SHOWCASE_OWNER_EMAIL,
    createdDaysAgo: 5,
    conversation: {
      buyerEmail: 'tomas.svoboda@hraci.cz',
      messages: [
        { fromBuyer: true, content: 'Ahoj, jsou uvnitř i česká pravidla a všechny karty tras?' },
        {
          fromBuyer: false,
          content: 'Ahoj Tomáši, ano – kompletní česká verze včetně všech 46 karet cílových stanic i pravidel.',
        },
        { fromBuyer: true, content: 'Skvělé, ozvu se ve čtvrtek, rád bych si ji zamluvil!' },
      ],
    },
  },
  {
    title: 'Carcassonne + 2 rozšíření (Hospody a katedrály, Kupci)',
    description:
      'Skvělý vstupní balíček Carcassonne v české verzi s dvěma nejoblíbenějšími rozšířeními v jedné krabici. Kartičky čisté, kompletní meeplové.',
    price: 590,
    city: 'Praha',
    condition: 'GOOD',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.CARCASSONNE },
    sellerEmail: SHOWCASE_OWNER_EMAIL,
    createdDaysAgo: 9,
  },
  {
    title: 'Osadníci z Katanu – klasická základní sada',
    description:
      'Hranější kus, který s námi odehrál desítky večerů. Všechny dílky a suroviny jsou kompletní, krabice nese známky běžného používání – ideální na chatu.',
    price: 450,
    city: 'Praha',
    condition: 'WORN',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.CATAN },
    sellerEmail: SHOWCASE_OWNER_EMAIL,
    createdDaysAgo: 14,
  },
  {
    title: 'Dixit – základní hra s obalenými kartami',
    description:
      'Krásně zachovalý Dixit, všech 84 velkých karet od začátku v obalech. Již prodáno.',
    price: 520,
    city: 'Praha',
    condition: 'LIKE_NEW',
    status: 'SOLD',
    gameQuery: { bggId: ENRICHED_BGG.DIXIT },
    sellerEmail: SHOWCASE_OWNER_EMAIL,
    createdDaysAgo: 25,
  },

  // --- Wishlist matches for Honza (SETI, Gloomhaven, Pandemic Legacy, Arnak) ---
  {
    title: SHOWCASE_BAZAAR_TITLES.PETRA_SETI,
    description:
      'Nový, pouze rozbalený český sci-fi hit SETI od CGE. Komponenty nevyloupané, nakonec se nám sešly dva kusy v partě. Osobní předání Brno nebo Zásilkovna.',
    price: 1590,
    city: 'Brno',
    condition: 'NEW',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.SETI },
    sellerEmail: 'petra.novakova@hraci.cz',
    createdDaysAgo: 1,
    conversation: {
      buyerEmail: SHOWCASE_OWNER_EMAIL,
      messages: [
        {
          fromBuyer: true,
          content: 'Ahoj Petro, měl bych velký zájem o SETI! Vezmeš ji prosím ve čtvrtek do Meeple Baru?',
        },
        {
          fromBuyer: false,
          content: 'Ahoj Honzo, jasně, schovávám ti ji a ve čtvrtek ji přinesu!',
        },
      ],
    },
  },
  {
    title: 'Gloomhaven – česká edice + odnímatelné nálepky',
    description:
      'Masivní kampaňová hra Gloomhaven v češtině se zakoupenou sadou odnímatelných nálepek, takže lze hrát celou kampaň znovu od začátku. Kompletní včetně figurek.',
    price: 2790,
    city: 'Praha',
    condition: 'GOOD',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.GLOOMHAVEN },
    sellerEmail: 'martin.cerny@hraci.cz',
    createdDaysAgo: 3,
  },
  {
    title: 'Pandemic Legacy: Season 1 – červená krabice (ve fólii)',
    description:
      'Zcela nová, nerozbalená kampaňová klasika Pandemic Legacy (1. sezóna) v originální fólii. Ideální dárek pro 2–4 hráče.',
    price: 1390,
    city: 'Plzeň',
    condition: 'NEW',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.PANDEMIC_LEGACY },
    sellerEmail: 'jakub.kucera@hraci.cz',
    createdDaysAgo: 4,
  },
  {
    title: 'Ztracený ostrov Arnak + obaly na všechny karty',
    description:
      'Česká edice populární dobrodružné strategie od CGE. Hráno asi pětkrát, karty celou dobu v průhledných obalech, komponenty jako nové.',
    price: 1090,
    city: 'Olomouc',
    condition: 'LIKE_NEW',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.ARNAK },
    sellerEmail: 'eva.vesela@hraci.cz',
    createdDaysAgo: 6,
  },

  // --- Additional rich community listings across Czech cities (all with game cover images) ---
  {
    title: 'Brass: Birmingham – Deluxe verze s kovovými žetony',
    description:
      'Špičkový stav, kompletní deluxe edice s těžkými žetony Iron Clays a plastovým insertem. Osobní předání v Brně nebo pojištěný balík.',
    price: 2290,
    city: 'Brno',
    condition: 'LIKE_NEW',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.BRASS_BIRMINGHAM },
    sellerEmail: 'martin.cerny@hraci.cz',
    createdDaysAgo: 3,
  },
  {
    title: 'Ark Nova – česká verze + pořadač na destičky',
    description:
      'Minimálně hraná Ark Nova v perfektním stavu, přiložen praktický 3D tištěný zásobník pro rychlou přípravu partie.',
    price: 1450,
    city: 'Praha',
    condition: 'LIKE_NEW',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.ARK_NOVA },
    sellerEmail: 'klara@deskohry.cz',
    createdDaysAgo: 5,
  },
  {
    title: 'Duna: Impérium – základní hra (CZ)',
    description:
      'Kompletní česká edice, karty v obalech Dragon Shield. Posílám přes Zásilkovnu nebo osobně v Ostravě.',
    price: 1120,
    city: 'Ostrava',
    condition: 'GOOD',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.DUNE_IMPERIUM },
    sellerEmail: 'filip.marek@hraci.cz',
    createdDaysAgo: 7,
  },
  {
    title: 'Duna: Impérium – Povstání (nová, hraná 1×)',
    description:
      'Samostatné pokračování Duny s obřími červy a týmovým režimem pro 6 hráčů. Hráno pouze jednou, naprosto netknutý stav.',
    price: 1350,
    city: 'Liberec',
    condition: 'LIKE_NEW',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.DUNE_UPRISING },
    sellerEmail: 'ondrej.horak@hraci.cz',
    createdDaysAgo: 4,
  },
  {
    title: 'Mars: Teraformace (Terraforming Mars) + dvouvrstvé desky',
    description:
      'Základní hra doplněná o oficiální dvouvrstvé desky hráčů, aby kostičky neklouzaly po stole. Kompletní a pečlivě udržovaná.',
    price: 1280,
    city: 'Hradec Králové',
    condition: 'GOOD',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.TERRAFORMING_MARS },
    sellerEmail: 'barbora.pokorna@hraci.cz',
    createdDaysAgo: 8,
  },
  {
    title: 'Through the Ages: Nový příběh civilizace',
    description:
      'Legendární civilizační hra od Vládi Chvátila v češtině. Karty roztříděné v krabičkách dle věků pro rychlý setup.',
    price: 1190,
    city: 'Brno',
    condition: 'GOOD',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.THROUGH_THE_AGES },
    sellerEmail: 'michal.ruzicka@hraci.cz',
    createdDaysAgo: 11,
  },
  {
    title: 'Na křídlech (Wingspan) – CZ edice s krmítkem',
    description:
      'Nádherná rodinná hra v bezvadném stavu včetně složené ptačí budky na kostky a zásobníku na karty.',
    price: 1050,
    city: 'Praha',
    condition: 'LIKE_NEW',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.WINGSPAN },
    sellerEmail: 'lucie.dvorakova@hraci.cz',
    createdDaysAgo: 6,
  },
  {
    title: 'Kaskádie (Cascadia) – Spiel des Jahres',
    description:
      'Kompletní česká verze, dřevěné žetony zvěře i látkový pytlík v super stavu. Skvělá hra pro 1–4 hráče.',
    price: 690,
    city: 'Olomouc',
    condition: 'LIKE_NEW',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.CASCADIA },
    sellerEmail: 'tereza.prochazkova@hraci.cz',
    createdDaysAgo: 10,
  },
  {
    title: 'Azul – keramické kachličky (kompletní)',
    description:
      'Abstraktní rodinná stálice ve skvělém stavu, nic nechybí. Možné předání v Plzni nebo zaslání Balíkovnou.',
    price: 620,
    city: 'Plzeň',
    condition: 'GOOD',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.AZUL },
    sellerEmail: 'marketa.nemcova@hraci.cz',
    createdDaysAgo: 12,
  },
  {
    title: 'Krycí jména (Codenames) – klasická párty verze',
    description:
      'Párty klasika na večery s přáteli. Mírně opotřebovaná krabice, karty slov v pěkném stavu.',
    price: 320,
    city: 'Ostrava',
    condition: 'WORN',
    status: 'ACTIVE',
    gameQuery: { bggId: ENRICHED_BGG.CODENAMES },
    sellerEmail: 'david.pospisil@hraci.cz',
    createdDaysAgo: 15,
  },
];

export async function seedBazaar(): Promise<void> {
  console.log('🛒 Seeding bazaar listings (strictly preferring games with cover images) & messages...');

  const userMap = await loadShowcaseUserMap();
  const gameCatalog = await loadShowcaseGameCatalog();

  if (gameCatalog.withImages.length === 0) {
    console.warn('  ⚠️ No games with cover images found. Run games seed first!');
    return;
  }

  const now = Date.now();
  let createdCount = 0;

  for (let i = 0; i < BAZAAR_LISTINGS.length; i++) {
    const spec = BAZAAR_LISTINGS[i]!;
    const seller = requireShowcaseUser(userMap, spec.sellerEmail);
    const game = resolveShowcaseGame(gameCatalog, spec.gameQuery, i);

    const existing = await prisma.bazaarListing.findFirst({
      where: { title: spec.title, sellerId: seller.id },
      select: { id: true },
    });

    const listing = existing
      ? existing
      : await prisma.bazaarListing.create({
          data: {
            title: spec.title,
            description: spec.description,
            price: spec.price,
            city: spec.city,
            condition: spec.condition,
            status: spec.status,
            gameId: game.id,
            sellerId: seller.id,
            createdAt: new Date(now - spec.createdDaysAgo * DAY_MS),
          },
          select: { id: true },
        });

    if (!existing) {
      createdCount += 1;
    }

    if (spec.conversation) {
      const buyer = userMap.get(spec.conversation.buyerEmail);
      if (buyer && buyer.id !== seller.id) {
        const existingThreadCount = await prisma.bazaarMessage.count({
          where: { listingId: listing.id, buyerId: buyer.id },
        });

        if (existingThreadCount === 0) {
          const threadStart = now - 5 * HOUR_MS;
          await prisma.bazaarMessage.createMany({
            data: spec.conversation.messages.map((msg, idx) => ({
              listingId: listing.id,
              buyerId: buyer.id,
              senderId: msg.fromBuyer ? buyer.id : seller.id,
              content: msg.content,
              createdAt: new Date(threadStart + idx * 900_000),
            })),
          });
        }
      }
    }
  }

  console.log(
    `✅ Bazaar ready (${createdCount} newly created, ${BAZAAR_LISTINGS.length} total listings with cover images).\n`
  );
}

if (process.argv[1]?.endsWith('bazaar.seed.ts')) {
  seedBazaar()
    .catch((err) => {
      console.error('❌ Error seeding bazaar:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
