import { spawnSync } from 'node:child_process';
import { prisma } from '../src/db.js';

function runCommand(command: string, args: string[]): void {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    env: process.env,
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(`Command "${command} ${args.join(' ')}" exited with status ${result.status}`);
  }
}

async function main(): Promise<void> {
  console.log('[db-init] Pushing Prisma schema to PostgreSQL...');
  runCommand('npx', ['prisma', 'db', 'push', '--schema=prisma/schema.prisma']);

  const forceSeed = process.env.FORCE_SEED === 'true';
  const [roleCount, userCount, gameCount] = await Promise.all([
    prisma.role.count(),
    prisma.user.count(),
    prisma.game.count(),
  ]);

  const isAlreadySeeded = roleCount > 0 && userCount > 0 && gameCount > 0;

  if (isAlreadySeeded && !forceSeed) {
    console.log(
      `[db-init] Database already seeded (${roleCount} roles, ${userCount} users, ${gameCount} games). Skipping seed.`
    );
    return;
  }

  console.log(
    forceSeed
      ? '[db-init] FORCE_SEED=true — running database seed...'
      : '[db-init] Fresh database detected — running full initial seed...'
  );
  runCommand('npm', ['run', 'db:seed']);
  console.log('[db-init] Initialization complete.');
}

main()
  .catch((err: unknown) => {
    console.error('[db-init] Initialization failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
