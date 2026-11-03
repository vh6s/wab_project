import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../db.js';
import type { AuthUser } from '../types/express.d.ts';

const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-me';

/**
 * Middleware that verifies the Bearer JWT token from the Authorization header.
 * Attaches the decoded user payload to req.user and verifies active account status.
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
    const payload = jwt.verify(token, JWT_SECRET) as AuthUser;
    req.user = payload;

    // Check if the user exists, their live role, and whether banned
    const userRecord = await prisma.user.findUnique({
      where: { id: payload.id },
      select: {
        isBanned: true,
        banReason: true,
        role: { select: { name: true } },
      },
    });

    if (!userRecord) {
      res.status(401).json({ error: 'User account no longer exists.' });
      return;
    }

    if (userRecord.isBanned) {
      res.status(403).json({
        error: 'Your account has been suspended by an administrator.',
        reason: userRecord.banReason || 'Violation of community guidelines.',
      });
      return;
    }

    req.user = {
      ...payload,
      role: userRecord.role?.name || payload.role,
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
 * If a valid Bearer JWT token is provided, attaches the user payload to req.user.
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
    const payload = jwt.verify(token, JWT_SECRET) as AuthUser;
    const userRecord = await prisma.user.findUnique({
      where: { id: payload.id },
      select: {
        isBanned: true,
        role: { select: { name: true } },
      },
    });

    if (userRecord && !userRecord.isBanned) {
      req.user = {
        ...payload,
        role: userRecord.role?.name || payload.role,
      };
    }
  } catch {
    // Ignore invalid tokens on public routes with optional auth
  }

  next();
}
