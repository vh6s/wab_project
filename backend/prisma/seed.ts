import { prisma } from '../src/db.js';
import { seedRoles } from './seeds/roles.seed.js';
import { seedGames } from './seeds/games.seed.js';
import { seedDevUsers } from './seeds/dev-users.seed.js';
import { seedPlugins } from './seeds/plugins.seed.js';
import { seedVenueDemoData } from './seeds/venue-stats.seed.js';
import { seedOtherVenues } from './seeds/venues.seed.js';
import { seedGroups } from './seeds/groups.seed.js';
import { seedSessions } from './seeds/sessions.seed.js';
import { seedTournaments } from './seeds/tournaments.seed.js';
import { seedBazaar } from './seeds/bazaar.seed.js';
import { seedShowcaseProfile } from './seeds/showcase-profile.seed.js';

async function main() {
  const isProdOnly = process.argv.includes('--prod');

  console.log('==============================================');
  if (isProdOnly) {
    console.log('🚀 RUNNING PRODUCTION SEED (Essential Roles only)');
  } else {
    console.log('🌱 RUNNING FULL DEVELOPMENT SHOWCASE SEED');
  }
  console.log('==============================================\n');

  // 1. Essential Roles (Always needed in both Prod & Dev)
  await seedRoles();

  // 2. Development showcase data - Skipped in production
  if (!isProdOnly) {
    await seedGames();
    await seedDevUsers();
    await seedPlugins();
    await seedVenueDemoData();
    await seedOtherVenues();
    await seedGroups();
    await seedSessions();
    await seedTournaments();
    await seedBazaar();
    await seedShowcaseProfile();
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
