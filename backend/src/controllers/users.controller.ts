import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../db.js';

/**
 * Retrieves a list of users from the database with optional search and role filtering.
 */
export async function getUsers(req: Request, res: Response): Promise<void> {
  const { search, role } = req.query;

  const whereClause: {
    role?: { name: string };
    OR?: Array<{
      username?: { contains: string; mode: 'insensitive' };
      email?: { contains: string; mode: 'insensitive' };
    }>;
  } = {};

  if (typeof role === 'string' && role.trim() !== '') {
    whereClause.role = { name: role.trim() };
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
    orderBy: {
      createdAt: 'desc',
    },
  });

  const formattedUsers = users.map((u) => ({
    id: u.id,
    email: u.email,
    username: u.username,
    role: u.role.name,
    avatarUrl: u.avatarUrl,
    bio: u.bio,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  }));

  res.json({
    total: formattedUsers.length,
    users: formattedUsers,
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
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  res.json({
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role.name,
      avatarUrl: user.avatarUrl,
      bio: user.bio,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
  });
}

/**
 * Permanently deletes the authenticated user's own account and associated records.
 */
export async function deleteMyAccount(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }

  // Optional password confirmation if supplied in body
  const { password } = req.body || {};
  if (password && typeof password === 'string') {
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({ error: 'Incorrect password. Account deletion aborted.' });
      return;
    }
  }

  await prisma.user.delete({
    where: { id: userId },
  });

  res.json({
    message: 'Your account has been permanently deleted.',
  });
}
