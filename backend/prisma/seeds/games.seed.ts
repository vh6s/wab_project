import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { prisma } from '../../src/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface EnrichedGameMeta {
  description: string;
  minPlayers: number;
  maxPlayers: number;
  playTimeMinutes: number;
  minAge: number;
  category?: string;
  imageUrl: string;
}

/**
 * Curated metadata (descriptions, player counts, playtimes, cover images) for
 * iconic games and Czech classics, keyed by BGG ID or title.
 */
export const ENRICHED_BY_BGG_ID: Record<number, EnrichedGameMeta> = {
  224517: {
    description:
      'Ekonomická strategie z období průmyslové revoluce v anglickém Birminghamu (1770–1870). Budujte kanály, železnice, uhelné doly, železárny a pivovary. Dlouhodobě #1 hra světového žebříčku BoardGameGeek.',
    minPlayers: 2,
    maxPlayers: 4,
    playTimeMinutes: 120,
    minAge: 14,
    category: 'Strategické hry',
    imageUrl: 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=900&q=80',
  },
  342942: {
    description:
      'Navrhněte a vybudujte moderní, vědecky řízenou zoologickou zahradu. Stavějte výběhy, ubytujte zvířata ze všech kontinentů a podporujte ochranářské projekty po celém světě.',
    minPlayers: 1,
    maxPlayers: 4,
    playTimeMinutes: 150,
    minAge: 14,
    category: 'Strategické hry',
    imageUrl: 'https://images.unsplash.com/photo-1534567153574-2b12153a87f0?auto=format&fit=crop&w=900&q=80',
  },
  161936: {
    description:
      'Epická kampaňová kooperativní hra, ve které váš tým vědců a specialistů čelí celosvětové pandemii v průběhu 12 měsíců. Každé rozhodnutí trvale mění herní svět.',
    minPlayers: 2,
    maxPlayers: 4,
    playTimeMinutes: 60,
    minAge: 13,
    category: 'Tematické hry',
    imageUrl: 'https://images.unsplash.com/photo-1584036561566-baf8f5f1b144?auto=format&fit=crop&w=900&q=80',
  },
  174430: {
    description:
      'Masivní taktická kooperativní hra na hrdiny v temném fantasy světě. Bojujte v kobkách pomocí unikátního karetního systému, vylepšujte své žoldnéře a odemykejte nové lokace.',
    minPlayers: 1,
    maxPlayers: 4,
    playTimeMinutes: 120,
    minAge: 14,
    category: 'Tematické hry',
    imageUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=900&q=80',
  },
  316554: {
    description:
      'Spojení deck-buildingu a worker-placementu ve světě Duny. Ovládněte jeden z Velkých rodů Impéria, bojujte o kontrolu nad pouštní planetou Arrakis a těžbu vzácného koření melanže.',
    minPlayers: 1,
    maxPlayers: 4,
    playTimeMinutes: 120,
    minAge: 13,
    category: 'Strategické hry',
    imageUrl: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=900&q=80',
  },
  397598: {
    description:
      'Samostatně hratelné pokračování hitu Duna: Impérium. Přináší špehy, rozšířené souboje, obří písečné červy a novou dynamiku pro až 6 hráčů v týmovém režimu.',
    minPlayers: 1,
    maxPlayers: 6,
    playTimeMinutes: 120,
    minAge: 13,
    category: 'Strategické hry',
    imageUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=900&q=80',
  },
  167791: {
    description:
      'Ve 25. století lidstvo začíná teraformovat planetu Mars. Řiďte obří korporaci, zvyšujte teplotu, hladinu kyslíku a pokrytí oceány, zakládejte města a vysazujte lesy.',
    minPlayers: 1,
    maxPlayers: 5,
    playTimeMinutes: 120,
    minAge: 12,
    category: 'Strategické hry',
    imageUrl: 'https://images.unsplash.com/photo-1614728894747-a83421e2b9c9?auto=format&fit=crop&w=900&q=80',
  },
  418059: {
    description:
      'Česká sci-fi strategická hra od CGE (Tomáš Holek). Pátrejte po mimozemské inteligenci, vysílejte sondy do sluneční soustavy, otáčejte ji a analyzujte signály ze vzdálených hvězd.',
    minPlayers: 1,
    maxPlayers: 4,
    playTimeMinutes: 120,
    minAge: 14,
    category: 'Strategické hry',
    imageUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=900&q=80',
  },
  182028: {
    description:
      'Legendární civilizační hra českého autora Vládi Chvátila. Veďte svůj národ od starověku až do moderní doby skrze vědu, kulturu, divy světa a vojenskou sílu.',
    minPlayers: 2,
    maxPlayers: 4,
    playTimeMinutes: 120,
    minAge: 14,
    category: 'Strategické hry',
    imageUrl: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=900&q=80',
  },
  169786: {
    description:
      'Alternativní historie východní Evropy 20. let 20. století. Obří kráčející mechy, zemědělství, asymetrické frakce a kontrola území kolem tajemné Továrny.',
    minPlayers: 1,
    maxPlayers: 5,
    playTimeMinutes: 115,
    minAge: 14,
    category: 'Strategické hry',
    imageUrl: 'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=900&q=80',
  },
  178900: {
    description:
      'Nejúspěšnější světová párty hra českého autora Vládi Chvátila (Krycí jména). Dva šéfové špionážních sítí dávají jednoslovné nápovědy svým týmům, aby odhalili všechny své agenty dříve než soupeř.',
    minPlayers: 2,
    maxPlayers: 8,
    playTimeMinutes: 15,
    minAge: 10,
    category: 'Párty hry',
    imageUrl: 'https://images.unsplash.com/photo-1516975080664-ed2fc6a32937?auto=format&fit=crop&w=900&q=80',
  },
  13: {
    description:
      'Nesmrtelná klasika Klause Teubera (Osadníci z Katanu). Obchodujte se surovinami, stavějte cesty, vesnice a města a staňte se vládcem ostrova Katan.',
    minPlayers: 3,
    maxPlayers: 4,
    playTimeMinutes: 75,
    minAge: 10,
    category: 'Rodinné hry',
    imageUrl: 'https://images.unsplash.com/photo-1606503153255-59d5e417b219?auto=format&fit=crop&w=900&q=80',
  },
  822: {
    description:
      'Kultovní hra s pokládáním kartiček krajiny kolem středověkého francouzského města Carcassonne. Obsazujte města, cesty, kláštery a louky svými družiníky.',
    minPlayers: 2,
    maxPlayers: 5,
    playTimeMinutes: 45,
    minAge: 7,
    category: 'Rodinné hry',
    imageUrl: 'https://images.unsplash.com/photo-1553481187-be93c21490a9?auto=format&fit=crop&w=900&q=80',
  },
  14996: {
    description:
      'Jízdenky, prosím! Evropa (Ticket to Ride: Europe). Propojujte evropské metropole železničními tratěmi, stavějte tunely, přívozy a nádraží v napínavé rodinné strategii.',
    minPlayers: 2,
    maxPlayers: 5,
    playTimeMinutes: 60,
    minAge: 8,
    category: 'Rodinné hry',
    imageUrl: 'https://images.unsplash.com/photo-1474487548417-781cb71495f3?auto=format&fit=crop&w=900&q=80',
  },
  39856: {
    description:
      'Kouzelná hra plná fantazie a poetických ilustrací. Vypravěč popíše svou kartu jedinou větou či asociací a ostatní hráči se snaží uhodnout, která karta na stole byla ta pravá.',
    minPlayers: 3,
    maxPlayers: 8,
    playTimeMinutes: 30,
    minAge: 8,
    category: 'Párty hry',
    imageUrl: 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=900&q=80',
  },
  266192: {
    description:
      'Na křídlech (Wingspan) – nádherně ilustrovaná strategická hra o přilákání nejrůznějších druhů ptáků do vaší přírodní rezervace. Kombinujte schopnosti ptáků v lese, na louce a ve vodě.',
    minPlayers: 1,
    maxPlayers: 5,
    playTimeMinutes: 70,
    minAge: 10,
    category: 'Rodinné hry',
    imageUrl: 'https://images.unsplash.com/photo-1444464666168-49d633b86797?auto=format&fit=crop&w=900&q=80',
  },
  295947: {
    description:
      'Kaskádie (Cascadia) – harmonická skládačka biotopů a divoké zvěře severozápadu Ameriky. Vítěz prestižního ocenění Spiel des Jahres.',
    minPlayers: 1,
    maxPlayers: 4,
    playTimeMinutes: 45,
    minAge: 10,
    category: 'Rodinné hry',
    imageUrl: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=900&q=80',
  },
  230802: {
    description:
      'Azul – abstraktní rodinná hra inspirovaná portugalskými keramickými kachlíky azulejos. Vyzdobte stěny královského paláce v Évoře a získejte nejvíce bodů.',
    minPlayers: 2,
    maxPlayers: 4,
    playTimeMinutes: 40,
    minAge: 8,
    category: 'Abstraktní hry',
    imageUrl: 'https://images.unsplash.com/photo-1558655146-d09347e92766?auto=format&fit=crop&w=900&q=80',
  },
  312484: {
    description:
      'Ztracený ostrov Arnak – český dobrodružný hit kombinující deck-building a worker-placement. Prozkoumávejte džungli, objevujte artefakty a porážejte strážce prastarých chrámů.',
    minPlayers: 1,
    maxPlayers: 4,
    playTimeMinutes: 90,
    minAge: 12,
    category: 'Strategické hry',
    imageUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=900&q=80',
  },
};

export const CZECH_CORE_GAMES = [
  {
    title: 'Prší',
    description:
      'Klasická a nejpopulárnější česká karetní hra pro 2 až 5 hráčů s mariášovými kartami (32 listů). Hráči se snaží co nejrychleji zbavit všech karet v ruce přebíjením stejné barvy nebo hodnoty. Speciální karty: Sedma nutí dalšího hráče brát 2 karty, Eso dává stop a Svršek mění barvu na přání.',
    minPlayers: 2,
    maxPlayers: 5,
    playTimeMinutes: 15,
    minAge: 6,
    category: 'Karetní hry',
    yearPublished: 1900,
    averageRating: 7.2,
    bayesAverage: 7.0,
    usersRated: 5400,
    imageUrl: 'https://images.unsplash.com/photo-1511193311914-0346f16efe90?auto=format&fit=crop&w=900&q=80',
  },
  {
    title: 'Poker',
    description:
      "Královská karetní hra Texas Hold'em pro 2 až 10 hráčů. Každý hráč obdrží dvě skryté karty a kombinuje je s pěti společnými kartami na stole s cílem sestavit nejsilnější kombinaci nebo přimět soupeře složit karty správným blafováním a promyšleným sázením.",
    minPlayers: 2,
    maxPlayers: 10,
    playTimeMinutes: 60,
    minAge: 18,
    category: 'Karetní hry',
    yearPublished: 1829,
    averageRating: 7.8,
    bayesAverage: 7.5,
    usersRated: 18500,
    imageUrl: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=900&q=80',
  },
  {
    title: 'Kostky',
    description:
      'Tradiční a oblíbená společenská hra s kostkami pro 2 až 6 hráčů (známá také jako Kostky KCD Farkle, V kostky či Vrchcáby). Hráči hází 6 kostkami, odkládají bodované kombinace a riskují mezi dalším hodem a zapsáním bodů.',
    minPlayers: 2,
    maxPlayers: 6,
    playTimeMinutes: 30,
    minAge: 8,
    category: 'Kostkové hry',
    yearPublished: 1403,
    averageRating: 7.6,
    bayesAverage: 7.3,
    usersRated: 9200,
    imageUrl: 'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?auto=format&fit=crop&w=900&q=80',
  },
];

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
  }
  result.push(current);
  return result;
}

function toPositiveIntOrNull(val: string | undefined): number | null {
  if (!val || val.trim() === '') return null;
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? Math.trunc(num) : null;
}

function toIntOrNull(val: string | undefined): number | null {
  if (!val || val.trim() === '') return null;
  const num = Number(val);
  return Number.isFinite(num) && num !== 0 ? Math.trunc(num) : null;
}

function toFloatOrNull(val: string | undefined): number | null {
  if (!val || val.trim() === '') return null;
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function deriveCategory(ranks: {
  abstractsRank: number | null;
  cgsRank: number | null;
  childrensGamesRank: number | null;
  familyGamesRank: number | null;
  partyGamesRank: number | null;
  strategyGamesRank: number | null;
  thematicRank: number | null;
  wargamesRank: number | null;
  isExpansion: boolean;
}): string {
  const candidates: Array<{ rank: number; label: string }> = [];
  if (ranks.strategyGamesRank) candidates.push({ rank: ranks.strategyGamesRank, label: 'Strategické hry' });
  if (ranks.familyGamesRank) candidates.push({ rank: ranks.familyGamesRank, label: 'Rodinné hry' });
  if (ranks.partyGamesRank) candidates.push({ rank: ranks.partyGamesRank, label: 'Párty hry' });
  if (ranks.thematicRank) candidates.push({ rank: ranks.thematicRank, label: 'Tematické hry' });
  if (ranks.wargamesRank) candidates.push({ rank: ranks.wargamesRank, label: 'Válečné hry' });
  if (ranks.abstractsRank) candidates.push({ rank: ranks.abstractsRank, label: 'Abstraktní hry' });
  if (ranks.cgsRank) candidates.push({ rank: ranks.cgsRank, label: 'Sběratelské a karetní' });
  if (ranks.childrensGamesRank) candidates.push({ rank: ranks.childrensGamesRank, label: 'Dětské hry' });

  if (candidates.length > 0) {
    candidates.sort((a, b) => a.rank - b.rank);
    return candidates[0]!.label;
  }

  return ranks.isExpansion ? 'Rozšíření' : 'Deskové hry';
}

/**
 * Seeds the board games catalog:
 * 1. Upserts Czech core games (Prší, Poker, Kostky) required by interactive plugins.
 * 2. Streams and bulk-imports the BGG CSV dataset (`boardgames2.11.2026.csv`).
 */
export async function seedGames(): Promise<void> {
  console.log('🎲 Seeding Czech core games (Prší, Poker, Kostky)...');

  const usedTitles = new Set<string>();

  for (const game of CZECH_CORE_GAMES) {
    usedTitles.add(game.title.toLowerCase());
    await prisma.game.upsert({
      where: { title: game.title },
      update: {
        description: game.description,
        minPlayers: game.minPlayers,
        maxPlayers: game.maxPlayers,
        playTimeMinutes: game.playTimeMinutes,
        minAge: game.minAge,
        category: game.category,
        yearPublished: game.yearPublished,
        averageRating: game.averageRating,
        bayesAverage: game.bayesAverage,
        usersRated: game.usersRated,
        imageUrl: game.imageUrl,
      },
      create: game,
    });
    console.log(`  ✓ Core game ready: "${game.title}"`);
  }

  const csvPath = path.resolve(__dirname, '../data/boardgames2.11.2026.csv');
  if (!fs.existsSync(csvPath)) {
    console.warn(`⚠️ CSV dataset not found at ${csvPath}. Skipping CSV import.`);
    return;
  }

  // Optional limit via env var SEED_GAMES_LIMIT (default: import all rows from CSV)
  const maxRows = process.env.SEED_GAMES_LIMIT ? Number(process.env.SEED_GAMES_LIMIT) : Infinity;

  console.log(`📦 Importing BGG CSV dataset from ${path.basename(csvPath)}...`);
  const startTime = Date.now();

  const fileStream = fs.createReadStream(csvPath, { encoding: 'utf8' });
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity,
  });

  const BATCH_SIZE = 2500;
  let batch: Array<{
    bggId: number;
    title: string;
    description: string | null;
    minPlayers: number;
    maxPlayers: number;
    playTimeMinutes: number | null;
    minAge: number | null;
    category: string;
    imageUrl: string | null;
    yearPublished: number | null;
    bggRank: number | null;
    bayesAverage: number | null;
    averageRating: number | null;
    usersRated: number;
    isExpansion: boolean;
    abstractsRank: number | null;
    cgsRank: number | null;
    childrensGamesRank: number | null;
    familyGamesRank: number | null;
    partyGamesRank: number | null;
    strategyGamesRank: number | null;
    thematicRank: number | null;
    wargamesRank: number | null;
  }> = [];

  let isHeader = true;
  let processed = 0;
  let insertedTotal = 0;

  for await (const line of rl) {
    if (isHeader) {
      isHeader = false;
      continue;
    }
    if (!line.trim()) continue;
    if (processed >= maxRows) break;

    const cols = parseCsvLine(line);
    const bggId = toPositiveIntOrNull(cols[0]);
    const rawName = (cols[1] || '').trim();
    if (!bggId || !rawName) continue;

    const yearPublished = toIntOrNull(cols[2]);
    const bggRank = toPositiveIntOrNull(cols[3]);
    const bayesAverage = toFloatOrNull(cols[4]);
    const averageRating = toFloatOrNull(cols[5]);
    const usersRated = toPositiveIntOrNull(cols[6]) ?? 0;
    const isExpansion = cols[7] === '1';
    const abstractsRank = toPositiveIntOrNull(cols[8]);
    const cgsRank = toPositiveIntOrNull(cols[9]);
    const childrensGamesRank = toPositiveIntOrNull(cols[10]);
    const familyGamesRank = toPositiveIntOrNull(cols[11]);
    const partyGamesRank = toPositiveIntOrNull(cols[12]);
    const strategyGamesRank = toPositiveIntOrNull(cols[13]);
    const thematicRank = toPositiveIntOrNull(cols[14]);
    const wargamesRank = toPositiveIntOrNull(cols[15]);

    // Ensure unique title across the catalog
    let uniqueTitle = rawName;
    const lower = uniqueTitle.toLowerCase();
    if (usedTitles.has(lower)) {
      uniqueTitle = yearPublished ? `${rawName} (${yearPublished})` : `${rawName} (#${bggId})`;
      if (usedTitles.has(uniqueTitle.toLowerCase())) {
        uniqueTitle = `${rawName} (#${bggId})`;
      }
    }
    usedTitles.add(uniqueTitle.toLowerCase());

    const enriched = ENRICHED_BY_BGG_ID[bggId];
    const category =
      enriched?.category ??
      deriveCategory({
        abstractsRank,
        cgsRank,
        childrensGamesRank,
        familyGamesRank,
        partyGamesRank,
        strategyGamesRank,
        thematicRank,
        wargamesRank,
        isExpansion,
      });

    batch.push({
      bggId,
      title: uniqueTitle,
      description: enriched?.description ?? null,
      minPlayers: enriched?.minPlayers ?? 1,
      maxPlayers: enriched?.maxPlayers ?? 4,
      playTimeMinutes: enriched?.playTimeMinutes ?? null,
      minAge: enriched?.minAge ?? null,
      category,
      imageUrl: enriched?.imageUrl ?? null,
      yearPublished,
      bggRank,
      bayesAverage,
      averageRating,
      usersRated,
      isExpansion,
      abstractsRank,
      cgsRank,
      childrensGamesRank,
      familyGamesRank,
      partyGamesRank,
      strategyGamesRank,
      thematicRank,
      wargamesRank,
    });

    processed++;

    if (batch.length >= BATCH_SIZE) {
      const res = await prisma.game.createMany({
        data: batch,
        skipDuplicates: true,
      });
      insertedTotal += res.count;
      batch = [];
      if (processed % 25000 === 0) {
        console.log(`  ...processed ${processed.toLocaleString('cs-CZ')} games`);
      }
    }
  }

  if (batch.length > 0) {
    const res = await prisma.game.createMany({
      data: batch,
      skipDuplicates: true,
    });
    insertedTotal += res.count;
  }

  // Ensure enriched top games have their latest descriptions & cover images even if already in DB
  for (const [bggIdStr, meta] of Object.entries(ENRICHED_BY_BGG_ID)) {
    const bggId = Number(bggIdStr);
    await prisma.game.updateMany({
      where: { bggId },
      data: {
        description: meta.description,
        minPlayers: meta.minPlayers,
        maxPlayers: meta.maxPlayers,
        playTimeMinutes: meta.playTimeMinutes,
        minAge: meta.minAge,
        ...(meta.category ? { category: meta.category } : {}),
        imageUrl: meta.imageUrl,
      },
    });
  }

  const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(
    `✅ BGG CSV import complete: ${processed.toLocaleString('cs-CZ')} rows processed (${insertedTotal.toLocaleString('cs-CZ')} new records added) in ${elapsedSec}s.\n`
  );
}

// Allow direct execution: npx tsx prisma/seeds/games.seed.ts
if (process.argv[1]?.endsWith('games.seed.ts')) {
  seedGames()
    .catch((err) => {
      console.error('❌ Error seeding games:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
