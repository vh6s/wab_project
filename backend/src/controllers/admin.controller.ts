import type { Request, Response } from 'express';
import { prisma } from '../db.js';
import type { AdminBanUserInput, AdminUpdateUserRoleInput } from '../schemas/admin.schema.js';

/**
 * Admin: Lists all registered users with administrative details, filters, and activity counts.
 */
export async function adminGetUsers(req: Request, res: Response): Promise<void> {
  const { search, role, isBanned } = req.query;

  const whereClause: {
    role?: { name: string };
    isBanned?: boolean;
    OR?: Array<{
      username?: { contains: string; mode: 'insensitive' };
      email?: { contains: string; mode: 'insensitive' };
    }>;
  } = {};

  if (typeof role === 'string' && role.trim() !== '') {
    whereClause.role = { name: role.trim() };
  }

  if (typeof isBanned === 'string') {
    whereClause.isBanned = isBanned === 'true';
  }

  if (typeof search === 'string' && search.trim() !== '') {
    const s = search.trim();
    whereClause.OR = [
      { username: { contains: s, mode: 'insensitive' } },
      { email: { contains: s, mode: 'insensitive' } },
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
      isBanned: true,
      banReason: true,
      createdAt: true,
      updatedAt: true,
      role: {
        select: {
          id: true,
          name: true,
        },
      },
      _count: {
        select: {
          hostedSessions: true,
          sessionParticipations: true,
          authoredPlugins: true,
          sessionMessages: true,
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
    isBanned: u.isBanned,
    banReason: u.banReason,
    avatarUrl: u.avatarUrl,
    bio: u.bio,
    activity: {
      hostedSessions: u._count.hostedSessions,
      participatedSessions: u._count.sessionParticipations,
      authoredPlugins: u._count.authoredPlugins,
      chatMessages: u._count.sessionMessages,
    },
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  }));

  res.json({
    total: formattedUsers.length,
    users: formattedUsers,
  });
}

/**
 * Admin: Retrieves full administrative details of a single user.
 */
export async function adminGetUserById(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'User ID is required.' });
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
      isBanned: true,
      banReason: true,
      createdAt: true,
      updatedAt: true,
      role: {
        select: {
          id: true,
          name: true,
        },
      },
      _count: {
        select: {
          hostedSessions: true,
          sessionParticipations: true,
          authoredPlugins: true,
          sessionMessages: true,
        },
      },
      hostedSessions: {
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          status: true,
          startTime: true,
        },
      },
      authoredPlugins: {
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          status: true,
          version: true,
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
      isBanned: user.isBanned,
      banReason: user.banReason,
      avatarUrl: user.avatarUrl,
      bio: user.bio,
      activity: {
        hostedSessions: user._count.hostedSessions,
        participatedSessions: user._count.sessionParticipations,
        authoredPlugins: user._count.authoredPlugins,
        chatMessages: user._count.sessionMessages,
      },
      recentHostedSessions: user.hostedSessions,
      recentAuthoredPlugins: user.authoredPlugins,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
  });
}

/**
 * Admin: Bans or unbans a user account.
 */
export async function adminBanUser(
  req: Request<{ id: string }, {}, AdminBanUserInput>,
  res: Response
): Promise<void> {
  const adminId = req.user!.id;
  const { id } = req.params;
  const { isBanned, banReason } = req.body;

  if (id === adminId) {
    res.status(400).json({ error: 'You cannot ban your own administrator account.' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const updatedUser = await prisma.user.update({
    where: { id },
    data: {
      isBanned,
      banReason: isBanned ? (banReason ?? 'Violated community guidelines.') : null,
    },
    select: {
      id: true,
      email: true,
      username: true,
      isBanned: true,
      banReason: true,
      updatedAt: true,
    },
  });

  res.json({
    message: isBanned
      ? `User ${updatedUser.username} has been suspended.`
      : `User ${updatedUser.username} suspension has been lifted.`,
    user: updatedUser,
  });
}

/**
 * Admin: Updates user role (e.g. promote to ADMIN, assign BUSINESS_OWNER).
 */
export async function adminUpdateUserRole(
  req: Request<{ id: string }, {}, AdminUpdateUserRoleInput>,
  res: Response
): Promise<void> {
  const adminId = req.user!.id;
  const { id } = req.params;
  const { roleName } = req.body;

  if (id === adminId && roleName !== 'ADMIN') {
    res.status(400).json({ error: 'You cannot remove administrator privileges from yourself.' });
    return;
  }

  const role = await prisma.role.findUnique({
    where: { name: roleName },
  });

  if (!role) {
    res.status(404).json({ error: `Role "${roleName}" does not exist in the database.` });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const updatedUser = await prisma.user.update({
    where: { id },
    data: {
      roleId: role.id,
    },
    select: {
      id: true,
      email: true,
      username: true,
      role: {
        select: {
          name: true,
        },
      },
      updatedAt: true,
    },
  });

  res.json({
    message: `User ${updatedUser.username} role changed to ${updatedUser.role.name}.`,
    user: {
      id: updatedUser.id,
      email: updatedUser.email,
      username: updatedUser.username,
      role: updatedUser.role.name,
      updatedAt: updatedUser.updatedAt,
    },
  });
}

/**
 * Admin: Permanently deletes a user account.
 */
export async function adminDeleteUser(req: Request, res: Response): Promise<void> {
  const adminId = req.user!.id;
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'A valid User ID string is required.' });
    return;
  }

  if (id === adminId) {
    res.status(400).json({ error: 'You cannot delete your own administrator account.' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  await prisma.user.delete({
    where: { id },
  });

  res.json({
    message: `User account ${user.username} (${user.email}) has been permanently deleted.`,
  });
}
