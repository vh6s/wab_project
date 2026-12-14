import { createRemoteJWKSet, jwtVerify } from 'jose';
import jwt from 'jsonwebtoken';
import { Prisma } from '@prisma/client';
import { prisma } from '../db.js';

const KEYCLOAK_URL = (process.env.KEYCLOAK_URL || 'http://localhost:8080').replace(/\/+$/, '');
const KEYCLOAK_REALM = process.env.KEYCLOAK_REALM || 'boardgames';
const KEYCLOAK_CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID || 'deskoverz-frontend';
const EXPECTED_ISSUER = process.env.KEYCLOAK_ISSUER || `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}`;
const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-me';

const JWKS_URI = new URL(
  process.env.KEYCLOAK_JWKS_URI ||
    `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/certs`
);
const remoteJwks = createRemoteJWKSet(JWKS_URI);

const PLATFORM_ROLES = ['ADMIN', 'BUSINESS_OWNER', 'BUSINESS_EMPLOYEE', 'USER'] as const;
type PlatformRole = (typeof PLATFORM_ROLES)[number];

export interface KeycloakTokenClaims {
  id?: string;
  sub?: string;
  iss?: string;
  azp?: string;
  aud?: string | string[];
  email?: string;
  preferred_username?: string;
  picture?: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  role?: string;
  realm_access?: {
    roles?: string[];
  };
  resource_access?: Record<string, { roles?: string[] }>;
}

export interface ResolvedAuthUser {
  id: string;
  email: string;
  username: string;
  role: string;
  isBanned: boolean;
  banReason: string | null;
}

/**
 * Collects all role strings present in Keycloak `realm_access` and `resource_access` claims.
 */
function collectKeycloakRoles(claims: KeycloakTokenClaims): string[] {
  const realmRoles = Array.isArray(claims.realm_access?.roles) ? claims.realm_access.roles : [];
  const clientRoles = Array.isArray(claims.resource_access?.[KEYCLOAK_CLIENT_ID]?.roles)
    ? claims.resource_access[KEYCLOAK_CLIENT_ID].roles
    : [];

  return [...realmRoles, ...clientRoles];
}

/**
 * Checks whether the OIDC token explicitly assigns at least one Deskoverz platform role.
 */
function hasExplicitPlatformRole(claims: KeycloakTokenClaims): boolean {
  const roles = collectKeycloakRoles(claims);
  return roles.some((role) => (PLATFORM_ROLES as readonly string[]).includes(role));
}

/**
 * Maps Keycloak realm/client roles onto the highest-privilege Deskoverz application role.
 */
export function extractHighestRole(
  claims: KeycloakTokenClaims,
  fallbackRole: string = 'USER'
): PlatformRole {
  const roles = collectKeycloakRoles(claims);

  if (roles.includes('ADMIN')) return 'ADMIN';
  if (roles.includes('BUSINESS_OWNER')) return 'BUSINESS_OWNER';
  if (roles.includes('BUSINESS_EMPLOYEE')) return 'BUSINESS_EMPLOYEE';
  if (roles.includes('USER')) return 'USER';

  if ((PLATFORM_ROLES as readonly string[]).includes(fallbackRole)) {
    return fallbackRole as PlatformRole;
  }

  return 'USER';
}

/**
 * Verifies a Bearer access token cryptographically.
 *
 * - In production/development: validates RS256 signatures and issuer claims against
 *   Keycloak's remote JWKS endpoint (`/protocol/openid-connect/certs`).
 * - In Vitest test runs (`NODE_ENV === 'test'`): verifies HS256 test tokens signed with
 *   `JWT_SECRET` so integration suites stay fast and independent of a live Keycloak container.
 */
export async function verifyAccessToken(token: string): Promise<KeycloakTokenClaims> {
  if (process.env.NODE_ENV === 'test' && process.env.USE_REMOTE_JWKS !== 'true') {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (typeof decoded === 'string' || !decoded || typeof decoded !== 'object') {
      throw new Error('Invalid token payload.');
    }
    return decoded as KeycloakTokenClaims;
  }

  const { payload } = await jwtVerify(token, remoteJwks, {
    issuer: EXPECTED_ISSUER,
  });

  const claims = payload as unknown as KeycloakTokenClaims;
  if (claims.azp && claims.azp !== KEYCLOAK_CLIENT_ID) {
    throw new Error('Token authorized party does not match configured client.');
  }

  return claims;
}

/**
 * Finds a collision-free username inside PostgreSQL before JIT provisioning a new user.
 */
async function resolveUniqueUsername(preferredUsername: string, keycloakId: string): Promise<string> {
  const sanitizedBase = preferredUsername.trim().slice(0, 30) || `player_${keycloakId.slice(0, 6)}`;
  const existing = await prisma.user.findUnique({
    where: { username: sanitizedBase },
    select: { id: true },
  });

  if (!existing) {
    return sanitizedBase;
  }

  const suffix = `_${keycloakId.replace(/-/g, '').slice(0, 6)}`;
  const candidate = `${sanitizedBase.slice(0, 30 - suffix.length)}${suffix}`;
  const candidateConflict = await prisma.user.findUnique({
    where: { username: candidate },
    select: { id: true },
  });

  if (!candidateConflict) {
    return candidate;
  }

  return `player_${Date.now().toString(36).slice(-6)}_${keycloakId.replace(/-/g, '').slice(0, 4)}`;
}

/**
 * Validates an optional OIDC `picture` claim so only safe HTTP(S) avatar URLs are persisted.
 */
function sanitizePictureUrl(picture?: string): string | null {
  const trimmed = picture?.trim();
  if (!trimmed || trimmed.length > 1024) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Derives a safe public username from OIDC claims without leaking full email addresses
 * (e.g., Google logins where Keycloak sets `preferred_username` to the user's email).
 */
function derivePreferredUsername(
  claims: KeycloakTokenClaims,
  email: string,
  keycloakId: string
): string {
  const raw = claims.preferred_username?.trim();
  if (raw && !raw.includes('@')) {
    return raw;
  }

  const emailLocalPart = (email.split('@')[0] ?? '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^_+|_+$/g, '');

  return emailLocalPart || `player_${keycloakId.slice(0, 6)}`;
}

/**
 * Synchronizes an authenticated Keycloak user into the local PostgreSQL `users` table
 * using Just-In-Time (JIT) provisioning and links pre-existing seeded accounts by email.
 */
async function syncKeycloakUserToDb(claims: KeycloakTokenClaims): Promise<ResolvedAuthUser> {
  const keycloakId = claims.sub!;
  const email = (claims.email?.trim() || `${keycloakId}@keycloak.local`).toLowerCase();
  const preferredUsername = derivePreferredUsername(claims, email, keycloakId);
  const avatarFromToken = sanitizePictureUrl(claims.picture);
  const tokenHasRole = hasExplicitPlatformRole(claims);

  // 1. Lookup existing account by linked `keycloakId`
  let userRecord = await prisma.user.findUnique({
    where: { keycloakId },
    include: { role: { select: { name: true } } },
  });

  if (userRecord) {
    const targetRole = tokenHasRole
      ? extractHighestRole(claims, userRecord.role.name)
      : (userRecord.role.name as PlatformRole);
    const shouldSyncAvatar = Boolean(avatarFromToken && !userRecord.avatarUrl);

    if (
      userRecord.role.name !== targetRole ||
      (claims.email && userRecord.email !== email) ||
      shouldSyncAvatar
    ) {
      const roleRecord = await prisma.role.upsert({
        where: { name: targetRole },
        update: {},
        create: { name: targetRole },
      });

      userRecord = await prisma.user.update({
        where: { id: userRecord.id },
        data: {
          roleId: roleRecord.id,
          ...(claims.email ? { email } : {}),
          ...(shouldSyncAvatar && avatarFromToken ? { avatarUrl: avatarFromToken } : {}),
        },
        include: { role: { select: { name: true } } },
      });
    }

    return {
      id: userRecord.id,
      email: userRecord.email,
      username: userRecord.username,
      role: userRecord.role.name,
      isBanned: userRecord.isBanned,
      banReason: userRecord.banReason,
    };
  }

  // 2. Link existing seeded account with the same email if present
  const existingByEmail = await prisma.user.findUnique({
    where: { email },
    include: { role: { select: { name: true } } },
  });

  if (existingByEmail) {
    const targetRole = tokenHasRole
      ? extractHighestRole(claims, existingByEmail.role.name)
      : (existingByEmail.role.name as PlatformRole);
    const roleRecord = await prisma.role.upsert({
      where: { name: targetRole },
      update: {},
      create: { name: targetRole },
    });
    const shouldSyncAvatar = Boolean(avatarFromToken && !existingByEmail.avatarUrl);

    const linkedUser = await prisma.user.update({
      where: { id: existingByEmail.id },
      data: {
        keycloakId,
        roleId: roleRecord.id,
        ...(shouldSyncAvatar && avatarFromToken ? { avatarUrl: avatarFromToken } : {}),
      },
      include: { role: { select: { name: true } } },
    });

    return {
      id: linkedUser.id,
      email: linkedUser.email,
      username: linkedUser.username,
      role: linkedUser.role.name,
      isBanned: linkedUser.isBanned,
      banReason: linkedUser.banReason,
    };
  }

  // 3. JIT provision brand-new user record in PostgreSQL
  const initialRole = extractHighestRole(claims, 'USER');
  const roleRecord = await prisma.role.upsert({
    where: { name: initialRole },
    update: {},
    create: { name: initialRole },
  });
  const uniqueUsername = await resolveUniqueUsername(preferredUsername, keycloakId);

  try {
    const createdUser = await prisma.user.create({
      data: {
        keycloakId,
        email,
        username: uniqueUsername,
        passwordHash: null,
        avatarUrl: avatarFromToken,
        roleId: roleRecord.id,
      },
      include: { role: { select: { name: true } } },
    });

    return {
      id: createdUser.id,
      email: createdUser.email,
      username: createdUser.username,
      role: createdUser.role.name,
      isBanned: createdUser.isBanned,
      banReason: createdUser.banReason,
    };
  } catch (err) {
    // Handle concurrent first-request race condition safely
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const concurrentUser = await prisma.user.findFirst({
        where: { OR: [{ keycloakId }, { email }] },
        include: { role: { select: { name: true } } },
      });

      if (concurrentUser) {
        return {
          id: concurrentUser.id,
          email: concurrentUser.email,
          username: concurrentUser.username,
          role: concurrentUser.role.name,
          isBanned: concurrentUser.isBanned,
          banReason: concurrentUser.banReason,
        };
      }
    }
    throw err;
  }
}

/**
 * Verifies a Bearer token and resolves the backing PostgreSQL user record.
 * Returns `null` if an internal test token references a deleted user ID.
 */
export async function authenticateAndSyncUser(token: string): Promise<ResolvedAuthUser | null> {
  const claims = await verifyAccessToken(token);

  // Direct local-user lookup for legacy/existing integration test tokens `{ id, email, role }`
  if (!claims.sub && typeof claims.id === 'string') {
    const userRecord = await prisma.user.findUnique({
      where: { id: claims.id },
      include: { role: { select: { name: true } } },
    });

    if (!userRecord) {
      return null;
    }

    return {
      id: userRecord.id,
      email: userRecord.email,
      username: userRecord.username,
      role: userRecord.role.name || claims.role || 'USER',
      isBanned: userRecord.isBanned,
      banReason: userRecord.banReason,
    };
  }

  if (typeof claims.sub !== 'string' || claims.sub.trim() === '') {
    throw new Error('Access token missing required subject claim.');
  }

  return syncKeycloakUserToDb(claims);
}
