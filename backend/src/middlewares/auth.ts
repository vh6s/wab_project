import type { Request, Response, NextFunction } from 'express';
import { authenticateAndSyncUser } from '../services/keycloak-auth.service.js';

/**
 * Middleware that verifies the Bearer token (Keycloak OIDC JWT in production/dev,
 * or test token in test mode), synchronizes the user record in PostgreSQL,
 * attaches `req.user`, and enforces account suspension checks.
 */
export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Bearer authorization header.' });
    return;
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    res.status(401).json({ error: 'Authorization token not provided.' });
    return;
  }

  try {
    const resolvedUser = await authenticateAndSyncUser(token);

    if (!resolvedUser) {
      res.status(401).json({ error: 'User account no longer exists.' });
      return;
    }

    if (resolvedUser.isBanned) {
      res.status(403).json({
        error: 'Your account has been suspended by an administrator.',
        reason: resolvedUser.banReason || 'Violation of community guidelines.',
      });
      return;
    }

    req.user = {
      id: resolvedUser.id,
      email: resolvedUser.email,
      role: resolvedUser.role,
    };

    next();
  } catch (_err) {
    res.status(401).json({ error: 'Invalid or expired authorization token.' });
  }
}

/**
 * Middleware that ensures the authenticated user has one of the allowed roles.
 */
export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'User is not authenticated.' });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Forbidden: Insufficient permissions for this resource.' });
      return;
    }

    next();
  };
}

/**
 * Optional authentication middleware.
 * If a valid Bearer token is provided, synchronizes and attaches `req.user`.
 * If missing or invalid, proceeds as an unauthenticated guest without throwing 401.
 */
export async function optionalAuthenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    next();
    return;
  }

  try {
    const resolvedUser = await authenticateAndSyncUser(token);

    if (resolvedUser && !resolvedUser.isBanned) {
      req.user = {
        id: resolvedUser.id,
        email: resolvedUser.email,
        role: resolvedUser.role,
      };
    }
  } catch {
    // Ignore invalid tokens on public routes with optional auth
  }

  next();
}
