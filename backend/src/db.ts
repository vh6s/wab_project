import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not set in the environment variables.');
}

const adapter = new PrismaPg({ connectionString });

/**
 * Global Prisma Client instance configured with PostgreSQL adapter.
 */
export const prisma = new PrismaClient({ adapter });
