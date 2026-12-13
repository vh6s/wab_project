import { prisma } from '../../src/db.js';
import { seedVenueOperationalData } from './venue-stats.seed.js';

const VENUE_NAME = 'Gamingarna';
const DEFAULT_OWNER_EMAIL = 'vojtechbrenek173@gmail.com';
const ACTIVE_STAFF_EMAIL = 'petra.novakova@hraci.cz';
const INVITED_STAFF_EMAIL = 'tomas.svoboda@hraci.cz';

async function resolveOwner() {
  const existing = await prisma.user.findUnique({
    where: { email: DEFAULT_OWNER_EMAIL },
    select: { id: true, email: true, username: true },
  });
  if (existing) return existing;

  const role = await prisma.role.upsert({
    where: { name: 'BUSINESS_OWNER' },
    update: {},
    create: { name: 'BUSINESS_OWNER' },
  });

  return prisma.user.create({
    data: {
      email: DEFAULT_OWNER_EMAIL,
      username: 'vojtechbrenek173',
      passwordHash: null,
      roleId: role.id,
    },
    select: { id: true, email: true, username: true },
  });
}

export async function seedGamingarna(): Promise<void> {
  console.log('🎲 Seeding Gamingarna venue operational data & loan statistics...');

  let venue = await prisma.venueProfile.findFirst({
    where: { name: { equals: VENUE_NAME, mode: 'insensitive' } },
    select: {
      id: true,
      name: true,
      ownerId: true,
      description: true,
      contactEmail: true,
      phone: true,
      timeZone: true,
    },
  });

  if (!venue) {
    const owner = await resolveOwner();
    venue = await prisma.venueProfile.create({
      data: {
        name: VENUE_NAME,
        ownerId: owner.id,
        city: 'Kralice',
        address: 'Náměstí 12, Kralice na Hané',
        description:
          'Moderní herna deskových her v Kralicích s pohodlnými herními stoly, turnajovým zázemím a půjčovnou her domů.',
        contactEmail: DEFAULT_OWNER_EMAIL,
        phone: '+420 725 118 340',
        timeZone: 'Europe/Prague',
        status: 'PUBLISHED',
        publishedAt: new Date(),
      },
      select: {
        id: true,
        name: true,
        ownerId: true,
        description: true,
        contactEmail: true,
        phone: true,
        timeZone: true,
      },
    });
    console.log(`  ✓ Created venue "${venue.name}"`);
  } else {
    const patchData: { description?: string; contactEmail?: string; phone?: string } = {};
    if (!venue.description) {
      patchData.description =
        'Moderní herna deskových her s pohodlnými herními stoly, turnajovým zázemím a bohatou půjčovnou deskových her domů.';
    }
    if (!venue.contactEmail) patchData.contactEmail = DEFAULT_OWNER_EMAIL;
    if (!venue.phone) patchData.phone = '+420 725 118 340';
    if (Object.keys(patchData).length > 0) {
      await prisma.venueProfile.update({ where: { id: venue.id }, data: patchData });
    }
    console.log(`  ✓ Found venue "${venue.name}" (${venue.id})`);
  }

  await seedVenueOperationalData(venue.id, {
    timeZone: venue.timeZone || 'Europe/Prague',
    targetCatalogSize: 120,
    randomSeed: 20261213,
    preserveOpeningHours: true,
  });

  const [activeStaff, invitedStaff] = await Promise.all([
    prisma.user.findUnique({ where: { email: ACTIVE_STAFF_EMAIL }, select: { id: true } }),
    prisma.user.findUnique({ where: { email: INVITED_STAFF_EMAIL }, select: { id: true } }),
  ]);

  if (activeStaff && activeStaff.id !== venue.ownerId) {
    await prisma.venueProfileEmployee.upsert({
      where: { venueProfileId_userId: { venueProfileId: venue.id, userId: activeStaff.id } },
      update: {},
      create: {
        venueProfileId: venue.id,
        userId: activeStaff.id,
        status: 'ACTIVE',
        acceptedAt: new Date(),
      },
    });
  }

  if (invitedStaff && invitedStaff.id !== venue.ownerId) {
    await prisma.venueProfileEmployee.upsert({
      where: { venueProfileId_userId: { venueProfileId: venue.id, userId: invitedStaff.id } },
      update: {},
      create: {
        venueProfileId: venue.id,
        userId: invitedStaff.id,
        status: 'INVITED',
      },
    });
  }

  console.log('✅ Gamingarna venue statistics, tables, games & team ready!\n');
}

if (process.argv[1]?.endsWith('gamingarna.seed.ts')) {
  seedGamingarna()
    .catch((err) => {
      console.error('❌ Error seeding Gamingarna:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
