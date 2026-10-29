import bcrypt from 'bcryptjs';
import { prisma } from '../../src/db.js';

export const DEV_USERS = [
  {
    email: 'admin@boardgames.cz',
    username: 'admin',
    password: 'Password123',
    roleName: 'ADMIN',
    bio: 'Head administrator and board game curator.',
    avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
  },
  {
    email: 'honza@kostky.cz',
    username: 'honza_deskovkar',
    password: 'Password123',
    roleName: 'USER',
    bio: 'Heavy Euro fan (Brass, Ark Nova, Terraforming Mars). Looking for regular Thursday group.',
    avatarUrl: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150',
  },
  {
    email: 'klara@deskohry.cz',
    username: 'klara_dice',
    password: 'Password123',
    roleName: 'USER',
    bio: 'Board game reviewer and thematic ameritrash enthusiast (Dune, Nemesis, Root).',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
  },
  {
    email: 'info@bohemia-boards.cz',
    username: 'bohemia_boards_and_brews',
    password: 'Password123',
    roleName: 'BUSINESS_OWNER',
    bio: 'Bohemia Boards & Brews - Real Prague board game cafe in Vršovice with 500+ board games, craft beers, and table reservations.',
    avatarUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=150',
  },
  {
    email: 'kontakt@geekarna.cz',
    username: 'geekarna_praha',
    password: 'Password123',
    roleName: 'BUSINESS_OWNER',
    bio: 'Geekárna - Community gaming venue, tournament space, and game cafe in Prague.',
    avatarUrl: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=150',
  },
];

/**
 * Development & testing mock users seeder.
 * FOR DEVELOPMENT ONLY: Creates test accounts with demo password 'Password123'.
 */
export async function seedDevUsers(): Promise<void> {
  console.log('👤 Seeding development mock users...');

  // Ensure roles exist before inserting users
  const roles = await prisma.role.findMany();
  const roleMap = new Map(roles.map((r) => [r.name, r.id]));

  for (const user of DEV_USERS) {
    const roleId = roleMap.get(user.roleName);
    if (!roleId) {
      throw new Error(`Role "${user.roleName}" does not exist in the database. Run roles seed first!`);
    }

    const passwordHash = await bcrypt.hash(user.password, 10);

    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        roleId,
      },
      create: {
        email: user.email,
        username: user.username,
        passwordHash,
        roleId,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
      },
    });
    console.log(`  ✓ User ready: ${user.username} (${user.roleName})`);
  }

  console.log(`✅ ${DEV_USERS.length} mock users seeded successfully.`);
  console.log('🔑 All development users have the password: Password123\n');
}

// Allow direct execution: npx tsx prisma/seeds/dev-users.seed.ts
if (process.argv[1]?.endsWith('dev-users.seed.ts')) {
  seedDevUsers()
    .catch((err) => {
      console.error('❌ Error seeding users:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

