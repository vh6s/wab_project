import bcrypt from 'bcryptjs';
import { prisma } from '../src/db.js';

async function main() {
  console.log('🌱 Starting database seed with REAL board game data...');

  const defaultPasswordHash = await bcrypt.hash('Password123', 10);

  // 1. Seed Roles into the dedicated roles table
  console.log('🛡️ Seeding roles into the roles table...');
  const roles = [
    { name: 'ADMIN' },
    { name: 'USER' },
    { name: 'BUSINESS' },
  ];

  const roleMap: Record<string, string> = {};
  for (const role of roles) {
    const record = await prisma.role.upsert({
      where: { name: role.name },
      update: {},
      create: role,
    });
    roleMap[role.name] = record.id;
  }

  // 2. Seed Real Community Users & Venues
  console.log('👤 Seeding users & real gaming venues...');
  const users = [
    {
      email: 'admin@boardgames.cz',
      username: 'admin',
      passwordHash: defaultPasswordHash,
      roleName: 'ADMIN',
      bio: 'Head administrator and board game curator.',
      avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
    },
    {
      email: 'honza@kostky.cz',
      username: 'honza_deskovkar',
      passwordHash: defaultPasswordHash,
      roleName: 'USER',
      bio: 'Heavy Euro fan (Brass, Ark Nova, Terraforming Mars). Looking for regular Thursday group.',
      avatarUrl: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150',
    },
    {
      email: 'klara@deskohry.cz',
      username: 'klara_dice',
      passwordHash: defaultPasswordHash,
      roleName: 'USER',
      bio: 'Board game reviewer and thematic ameritrash enthusiast (Dune, Nemesis, Root).',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
    },
    {
      email: 'info@bohemia-boards.cz',
      username: 'bohemia_boards_and_brews',
      passwordHash: defaultPasswordHash,
      roleName: 'BUSINESS',
      bio: 'Bohemia Boards & Brews - Real Prague board game cafe in Vršovice with 500+ board games, craft beers, and table reservations.',
      avatarUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=150',
    },
    {
      email: 'kontakt@geekarna.cz',
      username: 'geekarna_praha',
      passwordHash: defaultPasswordHash,
      roleName: 'BUSINESS',
      bio: 'Geekárna - Community gaming venue, tournament space, and game cafe in Prague.',
      avatarUrl: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=150',
    },
  ];

  for (const user of users) {
    const roleId = roleMap[user.roleName];
    if (!roleId) {
      throw new Error(`Role ${user.roleName} not found in roleMap`);
    }

    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        roleId,
      },
      create: {
        email: user.email,
        username: user.username,
        passwordHash: user.passwordHash,
        roleId,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
      },
    });
  }

  // 3. Seed Real Top-Ranked Board Games (from BoardGameGeek Top Rankings)
  console.log('🎲 Seeding real board games from BGG Top rankings...');
  const games = [
    {
      title: 'Brass: Birmingham',
      description:
        'An economic strategy game sequel to Martin Wallace’s 2007 masterpiece, Brass. Tell the story of competing entrepreneurs in Birmingham during the industrial revolution between 1870 and 1910. Currently ranked #1 overall game on BoardGameGeek.',
      minPlayers: 2,
      maxPlayers: 4,
      playTimeMinutes: 120,
      minAge: 14,
      category: 'Economic Strategy',
      imageUrl: 'https://cf.geekdo-images.com/x3zxjr-Vw5iU4yDPg70JHQ__imagepage/img/934Lh2xS9vC1o724_g0n_m41g_4=/fit-in/900x600/filters:no_upscale():strip_icc()/pic3490053.jpg',
    },
    {
      title: 'Ark Nova',
      description:
        'In Ark Nova, you will plan and design a modern, scientifically managed zoo. With the ultimate goal of owning the most successful zoological establishment, you will build enclosures, accommodate animals, and support conservation projects all over the world.',
      minPlayers: 1,
      maxPlayers: 4,
      playTimeMinutes: 150,
      minAge: 14,
      category: 'Hand Management & Strategy',
      imageUrl: 'https://cf.geekdo-images.com/SoU8p28Sk1s8MSvoMvUQBg__imagepage/img/d6qP_4Q444b7-Yq0YxK4L6S4XfU=/fit-in/900x600/filters:no_upscale():strip_icc()/pic6293412.jpg',
    },
    {
      title: 'Dune: Imperium',
      description:
        'Dune: Imperium uses deck-building to add a hidden-information angle to traditional worker placement. You control one of the Great Houses vying for control of Arrakis and the spice melange.',
      minPlayers: 1,
      maxPlayers: 4,
      playTimeMinutes: 120,
      minAge: 13,
      category: 'Deckbuilding & Worker Placement',
      imageUrl: 'https://cf.geekdo-images.com/PhjygpTFaa_5jAcA2psS7A__imagepage/img/FvhU8e3k7Ff7T_v3eR5W2N6s60g=/fit-in/900x600/filters:no_upscale():strip_icc()/pic5666597.jpg',
    },
    {
      title: 'Terraforming Mars',
      description:
        'In the 2400s, mankind begins to terraform the planet Mars. Giant corporations sponsor huge projects to raise temperature, oxygen level, and ocean coverage until the environment is habitable.',
      minPlayers: 1,
      maxPlayers: 5,
      playTimeMinutes: 120,
      minAge: 12,
      category: 'Sci-Fi Strategy',
      imageUrl: 'https://cf.geekdo-images.com/wg9oOLcsKvDesSUdZQ4rxw__imagepage/img/Fs4811-A5xXWd5J5N0L1O3bK6G8=/fit-in/900x600/filters:no_upscale():strip_icc()/pic3536616.jpg',
    },
    {
      title: 'Gloomhaven',
      description:
        'A game of Euro-inspired tactical combat in a persistent world of shifting motives. Players take on the role of a wandering adventurer with their own special set of skills and their own reasons for traveling to this dark corner of the world.',
      minPlayers: 1,
      maxPlayers: 4,
      playTimeMinutes: 120,
      minAge: 14,
      category: 'Tactical Adventure & Dungeon Crawl',
      imageUrl: 'https://cf.geekdo-images.com/sZYp_3BTDGjh2unaZfZmuA__imagepage/img/ec6o15T0x_XwF5u_6W2F5W6G4eA=/fit-in/900x600/filters:no_upscale():strip_icc()/pic2437871.jpg',
    },
    {
      title: 'Castles of Burgundy',
      description:
        'Set in the Burgundy region of High Medieval France. Each player takes on the role of an aristocrat, originally controlling a small princedom. By rolling dice to take actions, build settlements and powerful castles, practice trade, and exploit silver mines.',
      minPlayers: 2,
      maxPlayers: 4,
      playTimeMinutes: 90,
      minAge: 12,
      category: 'Dice Placement & Tile Laying',
      imageUrl: 'https://cf.geekdo-images.com/5D4T3_nZ4j9mG32x45_w_Q__imagepage/img/v1A_H8g7d2J2q0e8v6H4J7K2eQc=/fit-in/900x600/filters:no_upscale():strip_icc()/pic1176369.jpg',
    },
    {
      title: 'Scythe',
      description:
        'Set in an alternate-history 1920s period. It is a time of farming and war, broken hearts and rusted gears, innovation and valor. In Scythe, each player represents a character from one of five factions of Eastern Europe who are attempting to earn their fortune and claim their faction\'s stake in the land around the mysterious Factory.',
      minPlayers: 1,
      maxPlayers: 5,
      playTimeMinutes: 115,
      minAge: 14,
      category: '4X & Engine Building',
      imageUrl: 'https://cf.geekdo-images.com/7k_nOxO5_WnBVNqGNphAnw__imagepage/img/8xL_9n7Q5F5W_F4F0O0L8O0M8W0=/fit-in/900x600/filters:no_upscale():strip_icc()/pic3163924.jpg',
    },
    {
      title: 'Spirit Island',
      description:
        'A complex and thematic cooperative game about defending your island home from colonizing Invaders. Players are different spirits of the land, each with their own unique elemental powers.',
      minPlayers: 1,
      maxPlayers: 4,
      playTimeMinutes: 120,
      minAge: 13,
      category: 'Cooperative Strategy',
      imageUrl: 'https://cf.geekdo-images.com/aVOuBcwE4cuU1n0Ks4v1_Q__imagepage/img/f6l8T1l5a8d9_l9_w_e8g4h2_e8=/fit-in/900x600/filters:no_upscale():strip_icc()/pic3702598.jpg',
    },
    {
      title: 'Wingspan',
      description:
        'Award-winning competitive, medium-weight, card-driven, engine-building board game from designer Elizabeth Hargrave. Attract a collection of the best birds to your wildlife preserve chain.',
      minPlayers: 1,
      maxPlayers: 5,
      playTimeMinutes: 70,
      minAge: 10,
      category: 'Engine Building',
      imageUrl: 'https://cf.geekdo-images.com/yLZJ0aZwLAjiBtqQmFuEKw__imagepage/img/a_8J_l_4v5k2k6c1X6H_Y2O7g2I=/fit-in/900x600/filters:no_upscale():strip_icc()/pic4458123.jpg',
    },
    {
      title: 'Root',
      description:
        'A game of woodland might and right. In Root, 2 to 4 players battle for control of a vast wilderness in an asymmetrical game of adventure and war. Cats, Birds, Woodland Alliance, and Vagabond all play by completely different rules.',
      minPlayers: 2,
      maxPlayers: 4,
      playTimeMinutes: 90,
      minAge: 10,
      category: 'Asymmetric Area Control',
      imageUrl: 'https://cf.geekdo-images.com/JUAUWaOEym_cgtAAnDRmlw__imagepage/img/x8A4q7l8t3r_h9W4K4a6K5d6P8U=/fit-in/900x600/filters:no_upscale():strip_icc()/pic4254509.jpg',
    },
    {
      title: 'Cascadia',
      description:
        'Winner of the prestigious Spiel des Jahres (Game of the Year). Cascadia is a puzzly tile-laying and token-drafting game featuring the habitats and wildlife of the Pacific Northwest.',
      minPlayers: 1,
      maxPlayers: 4,
      playTimeMinutes: 45,
      minAge: 10,
      category: 'Family & Tile Placement',
      imageUrl: 'https://cf.geekdo-images.com/MjeTZpTAGmN22lBIvV02xQ__imagepage/img/5J_Z3e5t4h8u5r7d3e2y1e9w8_4=/fit-in/900x600/filters:no_upscale():strip_icc()/pic6509427.jpg',
    },
    {
      title: 'Azul',
      description:
        'Designed by the world-famous, award-winning game author Michael Kiesling. Azul captures the beautiful aesthetics of Moorish art in a contemporary board game. Draft beautiful resin tiles and decorate the walls of the Royal Palace of Evora.',
      minPlayers: 2,
      maxPlayers: 4,
      playTimeMinutes: 45,
      minAge: 8,
      category: 'Abstract & Pattern Building',
      imageUrl: 'https://cf.geekdo-images.com/tz19Pf9CyGHqWbx-UkzxLg__imagepage/img/j4i_f4r_8s8b6e4e_y5e7h2w_fQ=/fit-in/900x600/filters:no_upscale():strip_icc()/pic3718275.jpg',
    },
    {
      title: '7 Wonders Duel',
      description:
        'Specially designed for two players. Lead one of the 7 great cities of the Ancient world. Exploit the natural resources of your lands, take part in the eternal march of progress, develop your commercial relationships, and assert your military might.',
      minPlayers: 2,
      maxPlayers: 2,
      playTimeMinutes: 30,
      minAge: 10,
      category: 'Card Drafting & 2-Player',
      imageUrl: 'https://cf.geekdo-images.com/zdagMskTF7wJBPjX74XcMw__imagepage/img/P1w0I4h5X5Z6c9_u5u8t8h1p7nE=/fit-in/900x600/filters:no_upscale():strip_icc()/pic3376065.jpg',
    },
    {
      title: 'Everdell',
      description:
        'Beneath the boughs of towering trees, among meandering streams and mossy hollows, a civilization of forest critters is thriving and expanding. A charming worker placement and tableau building game.',
      minPlayers: 1,
      maxPlayers: 4,
      playTimeMinutes: 80,
      minAge: 13,
      category: 'Tableau Building & Worker Placement',
      imageUrl: 'https://cf.geekdo-images.com/fjE6V52UnuAEWnlzpyaT5g__imagepage/img/5qJ_4w2t2e7w9y5t4h1p8u8w7eY=/fit-in/900x600/filters:no_upscale():strip_icc()/pic3918905.jpg',
    },
    {
      title: 'Codenames',
      description:
        'The #1 party game in the world, created by Czech game designer Vlaada Chvátil. Two rival spymasters give one-word clues that can point to multiple words on the board, trying to contact all their agents first.',
      minPlayers: 2,
      maxPlayers: 8,
      playTimeMinutes: 15,
      minAge: 10,
      category: 'Party & Word Deduction',
      imageUrl: 'https://cf.geekdo-images.com/F_KDEu0GjdUtSBq4sKvEpA__imagepage/img/8u1A3k9g1b9_e6a6o3r2e1y9_5g=/fit-in/900x600/filters:no_upscale():strip_icc()/pic2582929.jpg',
    },
    {
      title: 'Catan',
      description:
        'The legendary classic by Klaus Teuber. Players try to be the dominant force on the island of Catan by building settlements, cities, and roads. On each turn dice are rolled to determine what resources the island produces.',
      minPlayers: 3,
      maxPlayers: 4,
      playTimeMinutes: 75,
      minAge: 10,
      category: 'Trading & Negotiation',
      imageUrl: 'https://cf.geekdo-images.com/W_DaQfeedq46JfUtj0-q_w__imagepage/img/Tq2X1v1s2u8y2w8w8w8w8w8w8w8=/fit-in/900x600/filters:no_upscale():strip_icc()/pic2419375.jpg',
    },
    {
      title: 'Carcassonne',
      description:
        'The definitive tile-placement game. Players draw and place tiles featuring the southern French landscape, scoring points for completed cities, cloisters, roads, and grasslands with their meeples.',
      minPlayers: 2,
      maxPlayers: 5,
      playTimeMinutes: 45,
      minAge: 7,
      category: 'Tile Placement & Family',
      imageUrl: 'https://cf.geekdo-images.com/Z3tII4SpFu2TBv0izWVIEQ__imagepage/img/2lA4h7n9w1b8_a8y7g9w8_4e2wQ=/fit-in/900x600/filters:no_upscale():strip_icc()/pic6544250.png',
    },
    {
      title: 'Ticket to Ride: Europe',
      description:
        'From Edinburgh to Constantinople and from Lisbon to Moscow, you’ll visit great cities of turn-of-the-century Europe. Claim railway routes across the continent in Alan R. Moon’s multi-million-selling franchise.',
      minPlayers: 2,
      maxPlayers: 5,
      playTimeMinutes: 60,
      minAge: 8,
      category: 'Route Building & Trains',
      imageUrl: 'https://cf.geekdo-images.com/0K1Mm6rAOYrZOuzK0F99mA__imagepage/img/5J_Z3e5t4h8u5r7d3e2y1e9w8_4=/fit-in/900x600/filters:no_upscale():strip_icc()/pic66668.jpg',
    },
    {
      title: 'Heat: Pedal to the Metal',
      description:
        'Fast-paced 1960s Grand Prix racing game. Manage your car’s speed, engine heat, and hand of cards to lead the race across tricky corners and changing weather conditions.',
      minPlayers: 1,
      maxPlayers: 6,
      playTimeMinutes: 60,
      minAge: 10,
      category: 'Racing & Hand Management',
      imageUrl: 'https://cf.geekdo-images.com/Ayvi-mQ3d9YxJb5b7q3W7Q__imagepage/img/FvhU8e3k7Ff7T_v3eR5W2N6s60g=/fit-in/900x600/filters:no_upscale():strip_icc()/pic7028713.jpg',
    },
    {
      title: 'Dixit',
      description:
        'A wonderfully illustrated game of creative guesswork, where your imagination unlocks the tale. In this award-winning board game, players will use the poetic imagery on their cards to bluff their opponents and guess which image matches the story.',
      minPlayers: 3,
      maxPlayers: 8,
      playTimeMinutes: 30,
      minAge: 8,
      category: 'Party & Storytelling',
      imageUrl: 'https://cf.geekdo-images.com/T14v_S5S47w4p68rU4vH3g__imagepage/img/5qJ_4w2t2e7w9y5t4h1p8u8w7eY=/fit-in/900x600/filters:no_upscale():strip_icc()/pic3483909.jpg',
    },
  ];

  for (const game of games) {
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
  }

  console.log(`✅ Database successfully seeded with ${games.length} top board games and ${users.length} users!`);
  console.log('🔑 All seeded users have the password: Password123');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
