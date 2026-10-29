import { prisma } from '../../src/db.js';

export const ROLES = [
  { name: 'ADMIN' },
  { name: 'USER' },
  { name: 'BUSINESS_OWNER' },
  { name: 'BUSINESS_EMPLOYEE' },
] as const;

/**
 * Essential system roles seeder.
 * SAFE FOR PRODUCTION: Required for authorization and system operation.
 */
export async function seedRoles(): Promise<Record<string, string>> {
  console.log('🛡️ Seeding system roles...');

  const roleMap: Record<string, string> = {};

  for (const role of ROLES) {
    const record = await prisma.role.upsert({
      where: { name: role.name },
      update: {},
      create: role,
    });
    roleMap[role.name] = record.id;
    console.log(`  ✓ Role ready: ${role.name}`);
  }

  console.log('✅ System roles seeded successfully.\n');
  return roleMap;
}

// Allow direct execution: npx tsx prisma/seeds/roles.seed.ts
if (process.argv[1]?.endsWith('roles.seed.ts')) {
  seedRoles()
    .catch((err) => {
      console.error('❌ Error seeding roles:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

