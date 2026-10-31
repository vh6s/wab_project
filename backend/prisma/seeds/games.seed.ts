import { prisma } from '../../src/db.js';

export const BOARD_GAMES = [
  {
    title: 'Prší',
    description:
      'Klasická a nejpopulárnější česká karetní hra pro 2 až 5 hráčů s mariášovými kartami (32 listů). Hráči se snaží co nejrychleji zbavit všech karet v ruce přebíjením stejné barvy nebo hodnoty. Speciální karty: Sedma nutí dalšího hráče brát 2 karty, Eso dává stop a Svršek mění barvu na přání.',
    minPlayers: 2,
    maxPlayers: 5,
    playTimeMinutes: 15,
    minAge: 6,
    category: 'Karetní hry',
    imageUrl: 'https://images.unsplash.com/photo-1511193311914-0346f16efe90?auto=format&fit=crop&w=900&q=80',
  },
  {
    title: 'Poker',
    description:
      'Královská karetní hra Texas Hold\'em pro 2 až 10 hráčů. Každý hráč obdrží dvě skryté karty a kombinuje je s pěti společnými kartami na stole s cílem sestavit nejsilnější kombinaci nebo přimět soupeře složit karty správným blafováním a promyšleným sázením.',
    minPlayers: 2,
    maxPlayers: 10,
    playTimeMinutes: 60,
    minAge: 18,
    category: 'Karetní hry',
    imageUrl: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=900&q=80',
  },
  {
    title: 'Kostky',
    description:
      'Tradiční a oblíbená společenská hra s kostkami pro 2 až 6 hráčů (známá také jako V kostky, Vrchcáby či Yahtzee). Hráči hází kostkami, taktizují a zapisují si hodnotné kombinace (postupky, plný dům, generál) s cílem dosáhnout co nejvyššího celkového skóre.',
    minPlayers: 2,
    maxPlayers: 6,
    playTimeMinutes: 30,
    minAge: 8,
    category: 'Kostkové hry',
    imageUrl: 'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?auto=format&fit=crop&w=900&q=80',
  },
];

/**
 * Board games catalog development seeder.
 * FOR DEVELOPMENT & TESTING: Seeds only Prší, Poker and Kostky.
 */
export async function seedGames(): Promise<void> {
  console.log('🎲 Seeding board games catalog (Prší, Poker, Kostky)...');

  const allowedTitles = BOARD_GAMES.map((g) => g.title);

  // Clean up any other games and their related records
  await prisma.userGameCollection.deleteMany({
    where: { game: { title: { notIn: allowedTitles } } },
  });

  await prisma.plugin.deleteMany({
    where: { game: { title: { notIn: allowedTitles } } },
  });

  await prisma.gameSession.deleteMany({
    where: { game: { title: { notIn: allowedTitles } } },
  });

  await prisma.game.deleteMany({
    where: { title: { notIn: allowedTitles } },
  });

  for (const game of BOARD_GAMES) {
    await prisma.game.upsert({
      where: { title: game.title },
      update: {
        description: game.description,
        minPlayers: game.minPlayers,
        maxPlayers: game.maxPlayers,
        playTimeMinutes: game.playTimeMinutes,
        minAge: game.minAge,
        category: game.category,
        imageUrl: game.imageUrl,
      },
      create: game,
    });
    console.log(`  ✓ Game catalogued: "${game.title}"`);
  }

  console.log(`✅ ${BOARD_GAMES.length} board games seeded successfully.\n`);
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
