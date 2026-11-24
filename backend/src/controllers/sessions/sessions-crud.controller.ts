import type { Request, Response } from 'express';
import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../../db.js';
import { getIO } from '../../realtime/socket.js';
import type {
  CreateSessionInput,
  UpdateSessionStatusInput,
} from '../../schemas/sessions.schema.js';
import type { SessionLocationType, SessionStatus, ExperienceLevel } from '@prisma/client';

/**
 * Generates a short, human-readable invite code (e.g. "GAME-7X9B").
 */
export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `SES-${code}`;
}

/**
 * Creates a new gaming session.
 * The creator is automatically added as the HOST participant.
 */
export async function createSession(
  req: Request<{}, {}, CreateSessionInput>,
  res: Response
): Promise<void> {
  const userId = req.user!.id;
  const {
    title,
    description,
    gameId,
    pluginId,
    startTime,
    endTime,
    locationType,
    location,
    minPlayers,
    maxPlayers,
    isPublic,
    experienceLevel,
  } = req.body;

  // Verify that the requested game exists in catalog
  const game = await prisma.game.findUnique({
    where: { id: gameId },
  });

  if (!game) {
    res.status(404).json({ error: 'Selected board game does not exist.' });
    return;
  }

  // If a custom plugin was requested, verify it exists and is APPROVED
  let initialGameState: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput = Prisma.JsonNull;
  if (pluginId) {
    const plugin = await prisma.plugin.findUnique({
      where: { id: pluginId },
    });

    if (!plugin) {
      res.status(404).json({ error: 'Selected plugin does not exist.' });
      return;
    }

    if (plugin.status !== 'APPROVED') {
      res.status(400).json({ error: 'Only approved community plugins can be attached to a game session.' });
      return;
    }

    if (plugin.gameId !== gameId) {
      res.status(400).json({ error: 'The selected plugin is designed for a different board game.' });
      return;
    }

    if (plugin.defaultState) {
      initialGameState = plugin.defaultState as Prisma.InputJsonValue;
    }
  }

  // Generate unique invite code
  let inviteCode = generateInviteCode();
  let codeCollision = await prisma.gameSession.findUnique({ where: { inviteCode } });
  while (codeCollision) {
    inviteCode = generateInviteCode();
    codeCollision = await prisma.gameSession.findUnique({ where: { inviteCode } });
  }

  const session = await prisma.gameSession.create({
    data: {
      title,
      description: description ?? null,
      gameId,
      pluginId: pluginId ?? null,
      hostId: userId,
      inviteCode,
      startTime: new Date(startTime),
      endTime: endTime ? new Date(endTime) : null,
      locationType: (locationType as SessionLocationType) || 'OFFLINE',
      location: location ?? null,
      minPlayers: minPlayers ?? 2,
      maxPlayers: maxPlayers ?? 4,
      isPublic: isPublic ?? true,
      experienceLevel: (experienceLevel as ExperienceLevel) || 'ALL',
      gameState: initialGameState,
      status: 'OPEN',
      participants: {
        create: {
          userId,
          role: 'HOST',
          status: 'JOINED',
        },
      },
    },
    include: {
      game: true,
      plugin: {
        select: {
          id: true,
          name: true,
          version: true,
          uiSchema: true,
        },
      },
      host: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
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
      },
    },
  });

  res.status(201).json({
    message: 'Gaming session created successfully.',
    session,
  });
}

/**
 * Retrieves a list of public gaming sessions with optional filters.
 */
export async function getSessions(req: Request, res: Response): Promise<void> {
  const { gameId, status, locationType, experienceLevel, search } = req.query;

  const whereClause: Prisma.GameSessionWhereInput = {
    isPublic: true,
  };

  if (gameId && typeof gameId === 'string') {
    whereClause.gameId = gameId;
  }

  if (status && typeof status === 'string') {
    if (status !== 'ALL') {
      whereClause.status = status as SessionStatus;
    }
  } else {
    whereClause.status = { notIn: ['COMPLETED', 'CANCELLED'] };
  }

  if (locationType && typeof locationType === 'string') {
    whereClause.locationType = locationType as SessionLocationType;
  }

  if (experienceLevel && typeof experienceLevel === 'string') {
    whereClause.experienceLevel = experienceLevel as ExperienceLevel;
  }

  if (search && typeof search === 'string') {
    whereClause.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
      { location: { contains: search, mode: 'insensitive' } },
    ];
  }

  const sessions = await prisma.gameSession.findMany({
    where: whereClause,
    include: {
      game: true,
      host: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
        },
      },
      participants: {
        select: {
          id: true,
          userId: true,
          role: true,
          status: true,
        },
      },
      _count: {
        select: {
          participants: true,
        },
      },
    },
    orderBy: {
      startTime: 'asc',
    },
  });

  res.json({
    count: sessions.length,
    sessions,
  });
}

/**
 * Retrieves all sessions hosted by the authenticated user.
 */
export async function getMyHostedSessions(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const sessions = await prisma.gameSession.findMany({
    where: { hostId: userId },
    include: {
      game: true,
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
      },
      _count: {
        select: {
          participants: true,
          messages: true,
        },
      },
    },
    orderBy: {
      startTime: 'desc',
    },
  });

  res.json({
    count: sessions.length,
    sessions,
  });
}

/**
 * Retrieves all sessions where the authenticated user is a participant.
 */
export async function getMySessions(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { filter } = req.query;

  const participantWhere: Prisma.SessionParticipantWhereInput = { userId };

  if (filter === 'hosted') {
    participantWhere.role = 'HOST';
  } else if (filter === 'joined') {
    participantWhere.role = 'PLAYER';
  }

  const sessions = await prisma.gameSession.findMany({
    where: {
      participants: {
        some: participantWhere,
      },
    },
    include: {
      game: true,
      host: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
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
      },
      _count: {
        select: {
          participants: true,
          messages: true,
        },
      },
    },
    orderBy: {
      startTime: 'desc',
    },
  });

  res.json({
    count: sessions.length,
    sessions,
  });
}

/**
 * Retrieves detailed session information by its UUID or Invite Code.
 */
export async function getSessionById(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'A valid session ID or invite code is required.' });
    return;
  }

  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

  const session = await prisma.gameSession.findFirst({
    where: isUUID ? { id } : { inviteCode: id.toUpperCase() },
    include: {
      game: true,
      plugin: {
        select: {
          id: true,
          name: true,
          version: true,
          uiSchema: true,
          defaultState: true,
        },
      },
      host: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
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
          joinedAt: 'asc',
        },
      },
    },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
    return;
  }

  res.json({ session });
}

/**
 * Updates session status (only accessible by host or admin).
 */
export async function updateSessionStatus(
  req: Request<{ id: string }, {}, UpdateSessionStatusInput>,
  res: Response
): Promise<void> {
  const userId = req.user!.id;
  const userRole = req.user!.role;
  const { id } = req.params;
  const { status } = req.body;

  const session = await prisma.gameSession.findUnique({
    where: { id },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
    return;
  }

  if (session.hostId !== userId && userRole !== 'ADMIN') {
    res.status(403).json({ error: 'Only the session host or an admin can update session status.' });
    return;
  }

  const updatedSession = await prisma.gameSession.update({
    where: { id },
    data: { status },
  });

  getIO()?.to(`session:${id}`).emit('session:statusChanged', {
    sessionId: id,
    status: updatedSession.status,
    updatedBy: userId,
    timestamp: new Date().toISOString(),
  });

  res.json({
    message: `Session status updated to ${status}.`,
    session: updatedSession,
  });
}

/**
 * Permanently deletes or cancels a gaming session (host or admin only).
 */
export async function deleteSession(req: Request, res: Response): Promise<void> {
  const currentUserId = req.user!.id;
  const currentUserRole = req.user!.role;
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'Session ID is required.' });
    return;
  }

  const session = await prisma.gameSession.findUnique({
    where: { id },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
    return;
  }

  if (session.hostId !== currentUserId && currentUserRole !== 'ADMIN') {
    res.status(403).json({ error: 'Only the host or an administrator can delete this session.' });
    return;
  }

  await prisma.gameSession.delete({
    where: { id },
  });

  getIO()?.to(`session:${id}`).emit('session:cancelled', {
    sessionId: id,
    cancelledBy: currentUserId,
    timestamp: new Date().toISOString(),
  });

  res.json({
    message: 'Gaming session has been deleted.',
  });
}

