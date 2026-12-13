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

  // Optional password confirmation only when a local passwordHash exists
  const { password } = req.body || {};
  if (password && typeof password === 'string') {
    if (!user.passwordHash) {
      res.status(400).json({ error: 'Password verification is not available for externally authenticated accounts.' });
      return;
    }
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({ error: 'Incorrect password. Account deletion aborted.' });
      return;
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.gameSession.updateMany({
      where: { plugin: { authorId: userId } },
      data: { pluginId: null },
    });
    await tx.venueReservation.deleteMany({
      where: { table: { venueProfile: { ownerId: userId } } },
    });
    await tx.user.delete({
      where: { id: userId },
    });
  });

  res.json({
    message: 'Your account has been permanently deleted.',
  });
}

/**
 * Helper to compute player match history and lifetime statistics.
 */
async function computeUserMatchJournal(targetUserId: string) {
  const user = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, username: true, avatarUrl: true, createdAt: true },
  });

  if (!user) return null;

  const participations = await prisma.sessionParticipant.findMany({
    where: {
      userId: targetUserId,
      session: {
        status: 'COMPLETED',
      },
    },
    include: {
      session: {
        include: {
          game: {
            select: {
              id: true,
              title: true,
              category: true,
              imageUrl: true,
              playTimeMinutes: true,
            },
          },
          participants: {
            include: {
              user: {
                select: {
                  id: true,
                  username: true,
                  avatarUrl: true,
                },
              },
            },
            orderBy: {
              score: 'desc',
            },
          },
        },
      },
    },
    orderBy: {
      session: {
        endTime: 'desc',
      },
    },
  });

  let totalWins = 0;
  const totalMatches = participations.length;
  let totalScore = 0;
  let highestScore = 0;
  let totalPlaytimeMinutes = 0;
  const gameCounts = new Map<string, { title: string; count: number }>();

  const matches = participations.map((p) => {
    const s = p.session;
    if (p.isWinner) totalWins += 1;
    if (typeof p.score === 'number') {
      totalScore += p.score;
      if (p.score > highestScore) highestScore = p.score;
    }

    let durationMinutes: number | null = null;
    if (s.startTime && s.endTime) {
      durationMinutes = Math.round(
        (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / (1000 * 60)
      );
      if (durationMinutes > 0 && durationMinutes < 1440) {
        totalPlaytimeMinutes += durationMinutes;
      } else if (s.game.playTimeMinutes) {
        durationMinutes = s.game.playTimeMinutes;
        totalPlaytimeMinutes += s.game.playTimeMinutes;
      }
    } else if (s.game.playTimeMinutes) {
      durationMinutes = s.game.playTimeMinutes;
      totalPlaytimeMinutes += s.game.playTimeMinutes;
    }

    const gId = s.game.id;
    if (!gameCounts.has(gId)) {
      gameCounts.set(gId, { title: s.game.title, count: 0 });
    }
    gameCounts.get(gId)!.count += 1;

    const fellowPlayers = s.participants.map((fp) => ({
      userId: fp.user.id,
      username: fp.user.username,
      avatarUrl: fp.user.avatarUrl,
      role: fp.role,
      score: fp.score,
      isWinner: fp.isWinner,
    }));

    return {
      sessionId: s.id,
      sessionTitle: s.title,
      game: s.game,
      locationType: s.locationType,
      playedAt: s.endTime || s.startTime,
      durationMinutes,
      myResult: {
        role: p.role,
        score: p.score,
        isWinner: p.isWinner,
      },
      playerCount: s.participants.length,
      fellowPlayers,
    };
  });

  const totalLosses = totalMatches - totalWins;
  const winRatePercent = totalMatches > 0 ? Number(((totalWins / totalMatches) * 100).toFixed(1)) : 0;
  const averageScore = totalMatches > 0 ? Number((totalScore / totalMatches).toFixed(1)) : null;

  let favoriteGame: { title: string; matchesPlayed: number } | null = null;
  for (const item of gameCounts.values()) {
    if (!favoriteGame || item.count > favoriteGame.matchesPlayed) {
      favoriteGame = { title: item.title, matchesPlayed: item.count };
    }
  }

  return {
    player: user,
    stats: {
      totalMatchesPlayed: totalMatches,
      totalWins,
      totalLosses,
      winRatePercent,
      highestScoreRecorded: highestScore,
      averageScore,
      totalPlaytimeMinutes,
      totalPlaytimeHours: Number((totalPlaytimeMinutes / 60).toFixed(1)),
      favoriteGame,
    },
    matches,
  };
}

/**
 * Retrieves match history and lifetime gaming statistics for the authenticated user.
 */
export async function getMyMatchHistory(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const data = await computeUserMatchJournal(userId);

  if (!data) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  res.json(data);
}

/**
 * Retrieves public match history and gaming statistics for a specific user ID.
 */
export async function getUserMatchHistory(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'A valid User ID string is required.' });
    return;
  }

  const data = await computeUserMatchJournal(id);

  if (!data) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  res.json(data);
}

