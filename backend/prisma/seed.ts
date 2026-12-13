import { prisma } from '../src/db.js';
import { seedRoles } from './seeds/roles.seed.js';
import { seedGames } from './seeds/games.seed.js';
import { seedDevUsers } from './seeds/dev-users.seed.js';
import { seedPlugins } from './seeds/plugins.seed.js';
import { seedVenueDemoData } from './seeds/venue-stats.seed.js';
import { seedGroups } from './seeds/groups.seed.js';

async function main() {
  const isProdOnly = process.argv.includes('--prod');

  console.log('==============================================');
  if (isProdOnly) {
    console.log('🚀 RUNNING PRODUCTION SEED (Essential Roles only)');
  } else {
    console.log('🌱 RUNNING FULL DEVELOPMENT SEED (Roles, Games & Test Users)');
  }
  console.log('==============================================\n');

  // 1. Essential Roles (Always needed in both Prod & Dev)
  await seedRoles();

  // 2. Development demo data (Games, Test Users, Plugins & Demo Venue) - Skipped in production
  if (!isProdOnly) {
    await seedGames();
    await seedDevUsers();
    await seedPlugins();
    await seedVenueDemoData();
    await seedGroups();
  }

  console.log('🎉 Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
