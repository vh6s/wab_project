import { execSync } from 'child_process';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { prisma } from '../src/db.js';

/**
 * Verifies that the test runner is connected exclusively to the isolated
 * `boardgames_test` PostgreSQL database, provisions the database if it does not
 * exist yet, and pushes the current Prisma schema if its tables are missing.
 */
async function ensureTestDatabaseReady(): Promise<void> {
  const dbUrl = process.env.DATABASE_URL || '';

  // SAFETY GUARD: Prevent accidental destructive execution against the development
  // or production database. Every `beforeEach` hook wipes all tables, so we fail
  // immediately if `DATABASE_URL` does not explicitly target `boardgames_test`.
  if (!dbUrl.includes('boardgames_test')) {
    throw new Error(
      `SAFETY ERROR: Integration tests must run exclusively against the isolated test database (boardgames_test). Current DATABASE_URL: ${dbUrl}`
    );
  }

  // STEP 1: Connect to the default administrative 'postgres' database on the same
  // PostgreSQL instance to check whether the 'boardgames_test' database exists.
  // If it does not exist yet (e.g., on a fresh Docker container), create it automatically.
  const adminUrl = new URL(dbUrl);
  adminUrl.pathname = '/postgres';
  adminUrl.search = '';

  const adminClient = new pg.Client({ connectionString: adminUrl.toString() });
  await adminClient.connect();
  try {
    const res = await adminClient.query(
      "SELECT 1 FROM pg_database WHERE datname = 'boardgames_test'"
    );
    if (res.rowCount === 0) {
      await adminClient.query('CREATE DATABASE boardgames_test');
    }
  } finally {
    await adminClient.end();
  }

  // STEP 2: Connect directly to 'boardgames_test' and inspect the PostgreSQL system
  // catalog (`to_regclass`) to determine whether the Prisma schema tables (such as
  // `public.roles`) have already been created.
  const testClient = new pg.Client({ connectionString: dbUrl });
  await testClient.connect();
  let tablesExist = false;
  try {
    const check = await testClient.query("SELECT to_regclass('public.roles') AS reg");
    tablesExist = Boolean(check.rows[0]?.reg);
  } finally {
    await testClient.end();
  }

  // STEP 3: If the tables do not exist yet, execute `npx prisma db push` against
  // `boardgames_test` so the test database schema matches `prisma/schema.prisma`.
  if (!tablesExist) {
    execSync('npx prisma db push --schema=prisma/schema.prisma', {
      env: { ...process.env, DATABASE_URL: dbUrl },
      stdio: 'pipe',
    });
  }
}

/**
 * Global `beforeAll` hook:
 * Runs once before the test file starts. Ensures the isolated `boardgames_test`
 * database is provisioned, its schema is up to date, and the Prisma Client connection
 * pool is established.
 */
beforeAll(async () => {
  await ensureTestDatabaseReady();
  await prisma.$connect();
});

/**
 * Global `beforeEach` hook:
 * Runs before every individual `it(...)` test case to guarantee 100% test isolation
 * and repeatability.
 *
 * Deletion order matters because of PostgreSQL foreign-key constraints:
 * 1. `sessionMessage`     (depends on `gameSession` and `user`)
 * 2. `sessionParticipant` (depends on `gameSession` and `user`)
 * 3. `gameSession`        (depends on `game`, `plugin`, and `user`)
 * 4. `plugin`             (depends on `game` and `user`)
 * 5. `userGameCollection` (depends on `game` and `user`)
 * 6. `game`               (independent catalog entity)
 * 7. `user`               (depends on `role`)
 * 8. `role`               (root RBAC lookup entity)
 */
beforeEach(async () => {
  await prisma.tournamentMatch.deleteMany({});
  await prisma.tournamentParticipant.deleteMany({});
  await prisma.tournament.deleteMany({});
  await prisma.bazaarListing.deleteMany({});
  await prisma.groupMember.deleteMany({});
  await prisma.gameGroup.deleteMany({});
  await prisma.sessionMessage.deleteMany({});
  await prisma.sessionParticipant.deleteMany({});
  await prisma.gameSession.deleteMany({});
  await prisma.plugin.deleteMany({});
  await prisma.userGameCollection.deleteMany({});
  await prisma.game.deleteMany({});
  await prisma.user.deleteMany({});
  await prisma.role.deleteMany({});
});

/**
 * Global `afterAll` hook:
 * Runs once after all tests in the suite have finished. Gracefully closes the Prisma
 * Client connection pool so the Node.js process exits cleanly without hanging handles.
 */
afterAll(async () => {
  await prisma.$disconnect();
});
