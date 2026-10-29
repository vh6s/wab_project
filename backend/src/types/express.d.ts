import type { Role } from '@prisma/client';

/**
 * Standard user representation stored in JWT tokens and Express request.
 */
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
