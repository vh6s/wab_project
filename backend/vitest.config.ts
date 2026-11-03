import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';

/**
 * Vitest Test Runner Configuration for Backend Integration Testing.
 *
 * Key architectural settings:
 * 1. `setupFiles: ['./test/bootstrap.ts']`
 *    Registers the global database lifecycle module before any test suite runs.
 *    This ensures the isolated `boardgames_test` PostgreSQL database exists,
 *    the Prisma schema is pushed, and every single `it(...)` test starts with
 *    a completely clean database state (`beforeEach` table truncation).
 *
 * 2. `env: loadEnv('test', process.cwd(), '')`
 *    Explicitly loads all environment variables from `.env.test` (without prefix filtering)
 *    into `process.env` before importing the Express app and Prisma client, guaranteeing
 *    that `DATABASE_URL` points to `boardgames_test` and `NODE_ENV` is set to `"test"`.
 *
 * 3. `fileParallelism: false`
 *    Disables concurrent execution of multiple `.test.ts` files against the same
 *    shared PostgreSQL test database. If two files ran in parallel, one file's
 *    `beforeEach` database cleanup would wipe records while the other file is mid-test.
 *
 * 4. `testTimeout: 15000`
 *    Allows sufficient time (15 seconds) for initial database provisioning or complex
 *    multi-step End-to-End integration scenarios.
 */
export default defineConfig({
  test: {
    setupFiles: ['./test/bootstrap.ts'],
    env: loadEnv('test', process.cwd(), ''),
    fileParallelism: false,
    testTimeout: 15000,
  },
});
