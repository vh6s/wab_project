import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { describe, it, expect } from 'vitest';
import request from '../request.js';
import { prisma } from '../../src/db.js';
import { createTestUser } from '../helpers.js';

const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-me';

interface SignKeycloakClaimsOptions {
  sub?: string;
  email?: string;
  preferred_username?: string;
  picture?: string;
  roles?: string[];
  expiresIn?: jwt.SignOptions['expiresIn'];
}

/**
 * Helper: Generates a Keycloak OIDC-shaped Bearer access token containing standard
 * `sub`, `email`, `preferred_username`, optional `picture`, and `realm_access.roles` claims.
 */
function signKeycloakTestToken(options: SignKeycloakClaimsOptions = {}): string {
  const sub = options.sub ?? randomUUID();
  const payload = {
    sub,
    email: options.email ?? `kc_${sub.slice(0, 8)}@deskoverz.test`,
    preferred_username: options.preferred_username ?? `kc_player_${sub.slice(0, 6)}`,
    ...(options.picture ? { picture: options.picture } : {}),
    realm_access: {
      roles: options.roles ?? ['default-roles-boardgames', 'USER'],
    },
  };

  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: options.expiresIn ?? '1h',
  });
}

/**
 * ============================================================================
 * INTEGRATION TEST SUITE: KEYCLOAK OIDC AUTHENTICATION & JIT PROVISIONING
 * ============================================================================
 *
 * Verifies how the backend authentication middleware and `/api/auth/me` endpoints
 * process Keycloak OIDC Bearer tokens:
 *
 * 1. `GET    /api/auth/me`       – Just-In-Time (JIT) provisioning of brand-new Keycloak users
 * 2. `GET    /api/auth/me`       – Email-based account linking for pre-seeded local users (`keycloakId`)
 * 3. `GET    /api/auth/me`       – Automatic conflict resolution when `preferred_username` collides
 * 4. `GET    /api/admin/plugins` – Mapping Keycloak `realm_access.roles` (`ADMIN`, `BUSINESS_OWNER`, `USER`)
 * 5. `GET    /api/auth/me`       – Rejecting missing, malformed, wrong-signature, or expired tokens (`401`)
 * 6. `GET    /api/auth/me`       – Enforcing local account suspension (`isBanned: true` -> `403`)
 * 7. `DELETE /api/auth/me`       – Deleting a Keycloak-provisioned user account without a local password (`200`)
 */
describe('Keycloak OIDC Autentizace a JIT Synchronizace (/api/auth)', () => {
  it('200 OK – první přihlášení nového uživatele přes Keycloak automaticky vytvoří záznam v PostgreSQL (JIT provisioning)', async () => {
    // ARRANGE: Issue a Keycloak-shaped OIDC token for a user who does NOT exist in PostgreSQL yet.
    const keycloakSub = randomUUID();
    const token = signKeycloakTestToken({
      sub: keycloakSub,
      email: 'novy.hrac@deskoverz.cz',
      preferred_username: 'novy_deskovkar',
      roles: ['default-roles-boardgames', 'USER'],
    });

    // ACT: Call `GET /api/auth/me` with the Keycloak Bearer token.
    const res = await request
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT (HTTP Response): User profile is returned immediately without requiring a separate register endpoint.
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      email: 'novy.hrac@deskoverz.cz',
      username: 'novy_deskovkar',
      role: 'USER',
    });

    // ASSERT (Database Persistence): Confirm JIT provisioning created a user with `keycloakId = sub`
    // and `passwordHash = null` inside PostgreSQL.
    const dbUser = await prisma.user.findUnique({
      where: { keycloakId: keycloakSub },
      include: { role: true },
    });
    expect(dbUser).not.toBeNull();
    expect(dbUser?.email).toBe('novy.hrac@deskoverz.cz');
    expect(dbUser?.passwordHash).toBeNull();
    expect(dbUser?.role.name).toBe('USER');
  });

  it('200 OK – přihlášení existujícího uživatele ze seedu spáruje účet podle e-mailu a doplní keycloakId', async () => {
    // ARRANGE: Create an existing local user (simulating a pre-seeded account) without `keycloakId`.
    const seededUser = await createTestUser({
      email: 'honza@kostky.cz',
      username: 'honza_deskovkar',
      role: 'USER',
    });

    const keycloakSub = randomUUID();
    const token = signKeycloakTestToken({
      sub: keycloakSub,
      email: 'HONZA@KOSTKY.CZ', // Uppercase to verify case-insensitive email linking
      preferred_username: 'honza_deskovkar',
      roles: ['default-roles-boardgames', 'USER'],
    });

    // ACT: Call `GET /api/auth/me` using the Keycloak token matching the seeded user's email.
    const res = await request
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT: The backend links the existing record (`id === seededUser.id`) instead of creating
    // a duplicate row, and persists `keycloakId` onto the linked user.
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(seededUser.id);
    expect(res.body.user.username).toBe('honza_deskovkar');

    const totalUsers = await prisma.user.count({ where: { email: 'honza@kostky.cz' } });
    expect(totalUsers).toBe(1);

    const linkedUser = await prisma.user.findUnique({ where: { id: seededUser.id } });
    expect(linkedUser?.keycloakId).toBe(keycloakSub);
  });

  it('200 OK – vyřeší kolizi uživatelského jména (preferred_username) při JIT registraci nového hráče', async () => {
    // ARRANGE: Another user already owns the username `'meeple_pro'` under a different email.
    await createTestUser({
      email: 'existing@deskoverz.cz',
      username: 'meeple_pro',
    });

    const newKeycloakSub = randomUUID();
    const token = signKeycloakTestToken({
      sub: newKeycloakSub,
      email: 'newcomer@deskoverz.cz',
      preferred_username: 'meeple_pro',
      roles: ['USER'],
    });

    // ACT: Newcomer authenticates with a colliding `preferred_username`.
    const res = await request
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT: JIT provisioning appends a deterministic suffix instead of failing with P2002.
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('newcomer@deskoverz.cz');
    expect(res.body.user.username).not.toBe('meeple_pro');
    expect(res.body.user.username.startsWith('meeple_pro_')).toBe(true);
  });

  it('200 OK – správně mapuje Keycloak realm role (ADMIN a BUSINESS_OWNER) a povolí přístup do administrace', async () => {
    // ARRANGE: Issue an OIDC token carrying Keycloak's `'ADMIN'` realm role and another with `'BUSINESS_OWNER'`.
    const adminToken = signKeycloakTestToken({
      sub: randomUUID(),
      email: 'kc-admin@boardgames.cz',
      preferred_username: 'kc_admin',
      roles: ['default-roles-boardgames', 'ADMIN', 'USER'],
    });

    const businessToken = signKeycloakTestToken({
      sub: randomUUID(),
      email: 'kc-herna@boardgames.cz',
      preferred_username: 'kc_herna',
      roles: ['default-roles-boardgames', 'BUSINESS_OWNER', 'USER'],
    });

    // ACT & ASSERT 1: Business owner token syncs as `BUSINESS_OWNER`.
    const businessMeRes = await request
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${businessToken}`);
    expect(businessMeRes.status).toBe(200);
    expect(businessMeRes.body.user.role).toBe('BUSINESS_OWNER');

    // ACT & ASSERT 2: Admin token syncs as `ADMIN` and unlocks `/api/admin/plugins`.
    const adminMeRes = await request
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminMeRes.status).toBe(200);
    expect(adminMeRes.body.user.role).toBe('ADMIN');

    const adminQueueRes = await request
      .get('/api/admin/plugins')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminQueueRes.status).toBe(200);
  });

  it('401 Unauthorized – odmítne chybějící, neplatně podepsaný nebo expirovaný Keycloak token', async () => {
    // ACT & ASSERT 1: Missing Authorization header -> 401.
    const missingRes = await request.get('/api/auth/me');
    expect(missingRes.status).toBe(401);

    // ACT & ASSERT 2: Token signed with an untrusted secret -> 401.
    const forgedToken = jwt.sign({ sub: randomUUID(), email: 'hacker@evil.test' }, 'wrong-secret');
    const forgedRes = await request
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${forgedToken}`);
    expect(forgedRes.status).toBe(401);

    // ACT & ASSERT 3: Expired token -> 401.
    const expiredToken = signKeycloakTestToken({ expiresIn: '-10s' });
    const expiredRes = await request
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);
  });

  it('403 Forbidden – odmítne přístup uživateli, který byl zabanován v lokální databázi', async () => {
    // ARRANGE: Ban an existing user locally in PostgreSQL (`isBanned: true`), then have them present
    // a freshly issued valid Keycloak OIDC token.
    const keycloakSub = randomUUID();
    const roleRecord = await prisma.role.upsert({
      where: { name: 'USER' },
      update: {},
      create: { name: 'USER' },
    });

    await prisma.user.create({
      data: {
        keycloakId: keycloakSub,
        email: 'banned.kc@deskoverz.cz',
        username: 'banned_kc_player',
        passwordHash: null,
        roleId: roleRecord.id,
        isBanned: true,
        banReason: 'Opakované obcházení pravidel',
      },
    });

    const validToken = signKeycloakTestToken({
      sub: keycloakSub,
      email: 'banned.kc@deskoverz.cz',
      preferred_username: 'banned_kc_player',
    });

    // ACT: Attempt to load profile with the valid Keycloak token.
    const res = await request
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${validToken}`);

    // ASSERT: Even though the Keycloak token itself is valid, the local ban check blocks access (`403 Forbidden`).
    expect(res.status).toBe(403);
    expect(res.body.error).toContain('suspended');
  });

  it('200 OK – DELETE /api/auth/me umožní uživateli přihlášenému přes Keycloak smazat vlastní účet bez lokálního hesla', async () => {
    // ARRANGE: Authenticate a fresh Keycloak user (`passwordHash: null`) via `GET /api/auth/me`.
    const keycloakSub = randomUUID();
    const token = signKeycloakTestToken({
      sub: keycloakSub,
      email: 'delete.me@deskoverz.cz',
      preferred_username: 'delete_kc_user',
    });

    const meRes = await request
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    const createdUserId = meRes.body.user.id;

    // ACT: Request account deletion without passing a local password.
    const delRes = await request
      .delete('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    // ASSERT: Account is deleted (`200 OK`) and removed from PostgreSQL.
    expect(delRes.status).toBe(200);
    const dbCheck = await prisma.user.findUnique({ where: { id: createdUserId } });
    expect(dbCheck).toBeNull();
  });

  it('200 OK – při přihlášení přes Google odvodí bezpečnou přezdívku z e-mailu a uloží profilový obrázek (picture)', async () => {
    const keycloakSub = randomUUID();
    const googleAvatar = 'https://lh3.googleusercontent.com/a/karel-avatar';
    const token = signKeycloakTestToken({
      sub: keycloakSub,
      email: 'karel.novak@gmail.com',
      preferred_username: 'karel.novak@gmail.com',
      picture: googleAvatar,
      roles: ['default-roles-boardgames', 'USER'],
    });

    const res = await request
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('karel.novak@gmail.com');
    expect(res.body.user.username).toBe('karel.novak');
    expect(res.body.user.username).not.toContain('@');
    expect(res.body.user.avatarUrl).toBe(googleAvatar);

    const dbUser = await prisma.user.findUnique({ where: { keycloakId: keycloakSub } });
    expect(dbUser?.username).toBe('karel.novak');
    expect(dbUser?.avatarUrl).toBe(googleAvatar);
  });

  it('200 OK – při spárování účtu doplní chybějící avatarUrl z Google picture, ale nepřepíše vlastní avatar', async () => {
    const userWithoutAvatar = await createTestUser({
      email: 'bez.avataru@gmail.com',
      username: 'bez_avataru',
    });
    const userWithCustomAvatar = await createTestUser({
      email: 's.avatarem@gmail.com',
      username: 's_avatarem',
    });
    await prisma.user.update({
      where: { id: userWithCustomAvatar.id },
      data: { avatarUrl: 'https://cdn.deskoverz.cz/custom-avatar.png' },
    });

    const token1 = signKeycloakTestToken({
      sub: randomUUID(),
      email: 'bez.avataru@gmail.com',
      preferred_username: 'bez.avataru@gmail.com',
      picture: 'https://lh3.googleusercontent.com/a/synced-avatar',
    });
    const res1 = await request
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token1}`);

    expect(res1.status).toBe(200);
    expect(res1.body.user.id).toBe(userWithoutAvatar.id);
    expect(res1.body.user.avatarUrl).toBe('https://lh3.googleusercontent.com/a/synced-avatar');

    const token2 = signKeycloakTestToken({
      sub: randomUUID(),
      email: 's.avatarem@gmail.com',
      preferred_username: 's.avatarem@gmail.com',
      picture: 'https://lh3.googleusercontent.com/a/google-override-attempt',
    });
    const res2 = await request
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token2}`);

    expect(res2.status).toBe(200);
    expect(res2.body.user.id).toBe(userWithCustomAvatar.id);
    expect(res2.body.user.avatarUrl).toBe('https://cdn.deskoverz.cz/custom-avatar.png');
  });
});
