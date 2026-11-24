import type { Request, Response } from 'express';
import { prisma } from '../db.js';

/**
 * Retrieves the synchronized local PostgreSQL profile of the currently authenticated user.
 */
export async function getMe(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized access.' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: {
      id: true,
      email: true,
      username: true,
      avatarUrl: true,
      bio: true,
      createdAt: true,
      updatedAt: true,
      role: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!user) {
    res.status(404).json({ error: 'User profile not found.' });
    return;
  }

  res.json({
    user: {
      ...user,
      role: user.role.name,
    },
  });
}
