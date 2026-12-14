import jwt from 'jsonwebtoken';
import { Prisma, type PluginStatus, type SessionStatus } from '@prisma/client';
import { prisma } from '../src/db.js';

/**
 * Fallback JWT signing secret matching the backend authentication middleware (`src/middlewares/auth.ts`).
 * During test runs, `process.env.JWT_SECRET` is loaded from `.env.test` via `vitest.config.ts`.
 */
const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-me';

export interface TestUserOptions {
  email?: string;
  username?: string;
  role?: 'USER' | 'ADMIN';
  isBanned?: boolean;
  banReason?: string;
}

export interface TestUserResult {
  id: string;
  email: string;
  username: string;
  role: string;
  token: string;
}

/**
 * Monotonically increasing counter used to generate unique default emails, usernames,
 * game titles, and session invite codes within the same test case without collisions.
 */
let counter = 0;

/**
 * Factory helper: Creates a persisted user record in the `users` table along with
 * its corresponding RBAC role (`USER` or `ADMIN` in the `roles` table) and signs a
 * valid JWT Bearer token.
 *
 * Why this is used:
 * - Avoids repeating the `POST /api/auth/register` + `POST /api/auth/login` HTTP round-trips
 *   in every single domain test when testing Sessions or Plugins endpoints.
 * - Allows instant creation of specialized accounts such as `ADMIN` moderators or
 *   suspended (`isBanned: true`) users to test RBAC and ban-check middlewares.
 */
export async function createTestUser(options: TestUserOptions = {}): Promise<TestUserResult> {
  counter += 1;
  const roleName = options.role ?? 'USER';
  const email = options.email ?? `player${counter}@deskoverz.test`;
  const username = options.username ?? `Player_${counter}`;

  // Ensure the target role ('USER' or 'ADMIN') exists in the `roles` table.
  // `upsert` prevents duplicate-key errors when multiple users with the same role
  // are created inside the same test case.
  const roleRecord = await prisma.role.upsert({
    where: { name: roleName },
    update: {},
    create: { name: roleName },
  });

  // Insert the user record into the database with optional ban flags.
  const user = await prisma.user.create({
    data: {
      email,
      username,
      passwordHash: '$2b$10$testHashedPasswordPlaceholderForIntegrationTests12345',
      roleId: roleRecord.id,
      isBanned: options.isBanned ?? false,
      banReason: options.banReason ?? null,
    },
  });

  // Sign a JWT token containing the exact payload structure (`id`, `email`, `role`)
  // expected by the `authenticate` and `optionalAuthenticate` Express middlewares.
  const token = jwt.sign(
    { id: user.id, email: user.email, role: roleName },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  return {
    id: user.id,
    email: user.email,
    username: user.username,
    role: roleName,
    token,
  };
}

export interface TestGameOptions {
  title?: string;
  category?: string;
  minPlayers?: number;
  maxPlayers?: number;
}

/**
 * Factory helper: Creates a persisted board game record in the `games` catalog table.
 *
 * Every plugin (`Plugin.gameId`) and every gaming session (`GameSession.gameId`)
 * requires a valid foreign-key reference to an existing board game.
 */
export async function createTestGame(options: TestGameOptions = {}) {
  counter += 1;
  return prisma.game.create({
    data: {
      title: options.title ?? `Testovací Desková Hra ${counter}`,
      description: 'Testovací popis deskové hry pro integrační testy.',
      category: options.category ?? 'Strategická',
      minPlayers: options.minPlayers ?? 2,
      maxPlayers: options.maxPlayers ?? 4,
      playTimeMinutes: 90,
      minAge: 10,
      yearPublished: 2025,
    },
  });
}

export interface TestPluginOptions {
  gameId: string;
  authorId: string;
  name?: string;
  description?: string;
  version?: string;
  status?: PluginStatus;
  rejectionReason?: string | null;
  uiSchema?: Record<string, unknown>;
  defaultState?: Record<string, unknown>;
}

/**
 * Factory helper: Creates a persisted community plugin (Mini App) in the `plugins` table.
 *
 * Supports setting any lifecycle status (`PENDING`, `APPROVED`, `REJECTED`), custom
 * sandboxed HTML code (`uiSchema.html`), and initial game state (`defaultState`) so tests
 * can directly verify visibility rules, admin review transitions, and session attachment.
 */
export async function createTestPlugin(options: TestPluginOptions) {
  counter += 1;
  return prisma.plugin.create({
    data: {
      name: options.name ?? `Testovací Plugin ${counter}`,
      description: options.description ?? 'Interaktivní počítadlo skóre a správa tahů.',
      version: options.version ?? '1.0.0',
      gameId: options.gameId,
      authorId: options.authorId,
      status: options.status ?? 'PENDING',
      rejectionReason: options.rejectionReason ?? null,
      uiSchema: (options.uiSchema ?? {
        html: '<!DOCTYPE html><html><body><h1>Test Mini App</h1></body></html>',
      }) as Prisma.InputJsonValue,
      defaultState: options.defaultState
        ? (options.defaultState as Prisma.InputJsonValue)
        : Prisma.JsonNull,
    },
  });
}

export interface TestSessionOptions {
  hostId: string;
  gameId: string;
  pluginId?: string;
  title?: string;
  status?: SessionStatus;
  minPlayers?: number;
  maxPlayers?: number;
  isPublic?: boolean;
  inviteCode?: string;
  startTime?: Date;
  gameState?: Record<string, unknown>;
}

/**
 * Factory helper: Creates a persisted gaming session (`GameSession`) in the `game_sessions`
 * table and atomically inserts the creator as the first participant with role `HOST`
 * and status `JOINED` in the `session_participants` table.
 *
 * This mirrors the exact database state produced by `POST /api/sessions`, allowing
 * downstream tests (joining, leaving, kicking, turn rotation, chat, finishing) to
 * set up a ready-to-use gaming table in a single function call.
 */
export async function createTestSession(options: TestSessionOptions) {
  counter += 1;
  return prisma.gameSession.create({
    data: {
      title: options.title ?? `Testovací Herní Stůl ${counter}`,
      description: 'Večerní partička u deskové hry.',
      gameId: options.gameId,
      pluginId: options.pluginId ?? null,
      hostId: options.hostId,
      inviteCode: options.inviteCode ?? `SES-T${String(counter).padStart(4, '0')}`,
      startTime: options.startTime ?? new Date(Date.now() + 3600 * 1000),
      locationType: 'OFFLINE',
      location: 'Herna Brno',
      minPlayers: options.minPlayers ?? 2,
      maxPlayers: options.maxPlayers ?? 4,
      isPublic: options.isPublic ?? true,
      status: options.status ?? 'OPEN',
      gameState: options.gameState
        ? (options.gameState as Prisma.InputJsonValue)
        : Prisma.JsonNull,
      participants: {
        create: {
          userId: options.hostId,
          role: 'HOST',
          status: 'JOINED',
        },
      },
    },
    include: {
      participants: true,
    },
  });
}
