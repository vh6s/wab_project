import type { Request, Response } from 'express';
import { prisma } from '../db.js';
import type { Role } from '@prisma/client';

/**
 * Retrieves a list of users from the database with optional search and role filtering.
 */
export async function getUsers(req: Request, res: Response): Promise<void> {
  const { search, role } = req.query;

  const whereClause: {
    role?: Role;
    OR?: Array<{
      username?: { contains: string; mode: 'insensitive' };
      email?: { contains: string; mode: 'insensitive' };
    }>;
  } = {};

  if (typeof role === 'string' && ['USER', 'BUSINESS', 'ADMIN'].includes(role)) {
    whereClause.role = role as Role;
  }

  if (typeof search === 'string' && search.trim() !== '') {
    whereClause.OR = [
      { username: { contains: search.trim(), mode: 'insensitive' } },
      { email: { contains: search.trim(), mode: 'insensitive' } },
    ];
  }

  const users = await prisma.user.findMany({
    where: whereClause,
    select: {
      id: true,
      email: true,
      username: true,
      role: true,
      avatarUrl: true,
      bio: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  res.json({
    total: users.length,
    users,
  });
}

/**
 * Retrieves a single user profile by their ID.
 */
export async function getUserById(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'A valid User ID string is required.' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      username: true,
      role: true,
      avatarUrl: true,
      bio: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  res.json({ user });
}
