import type { Request, Response } from 'express';
import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import { getIO, DEFAULT_ICE_SERVERS, getCallParticipants } from '../realtime/socket.js';
import type {
  CreateSessionInput,
  UpdateSessionStatusInput,
  UpdateGameStateInput,
  CreateSessionMessageInput,
  FinishSessionInput,
} from '../schemas/sessions.schema.js';
import type { SessionLocationType, SessionStatus, ExperienceLevel } from '@prisma/client';

/**
 * Generates a short, human-readable invite code (e.g. "GAME-7X9B").
 */
function generateInviteCode(): string {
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
  const hostId = req.user!.id;
  const {
    title,
    description,
    gameId,
    pluginId,
    startTime,
    endTime,
    locationType = 'OFFLINE',
    location,
    minPlayers = 2,
    maxPlayers = 4,
    isPublic = true,
    experienceLevel = 'ALL',
  } = req.body;

  // Verify game exists
  const game = await prisma.game.findUnique({
    where: { id: gameId },
  });

  if (!game) {
    res.status(404).json({ error: 'Selected board game does not exist.' });
    return;
  }

  // Verify plugin if selected
  let initialGameState = null;
  if (pluginId) {
    const plugin = await prisma.plugin.findUnique({
      where: { id: pluginId },
    });

    if (!plugin) {
      res.status(404).json({ error: 'Selected plugin does not exist.' });
      return;
    }

    if (plugin.status !== 'APPROVED') {
      res.status(400).json({ error: 'The selected plugin has not been approved by an administrator yet.' });
      return;
    }

    if (plugin.gameId !== gameId) {
      res.status(400).json({ error: 'The selected plugin is for a different board game.' });
      return;
    }

    initialGameState = plugin.defaultState;
  }

  // Generate unique invite code
  let inviteCode = generateInviteCode();
  let existingCode = await prisma.gameSession.findUnique({ where: { inviteCode } });
  while (existingCode) {
    inviteCode = generateInviteCode();
    existingCode = await prisma.gameSession.findUnique({ where: { inviteCode } });
  }

  const session = await prisma.gameSession.create({
    data: {
      title,
      description: description ?? null,
      gameId,
      pluginId: pluginId ?? null,
      gameState: (initialGameState as Prisma.InputJsonValue) ?? Prisma.JsonNull,
      hostId,
      isPublic,
      inviteCode,
      startTime: new Date(startTime),
      endTime: endTime ? new Date(endTime) : null,
      locationType: locationType as SessionLocationType,
      location: location ?? null,
      minPlayers,
      maxPlayers,
      experienceLevel: experienceLevel as ExperienceLevel,
      participants: {
        create: {
          userId: hostId,
          role: 'HOST',
          status: 'JOINED',
        },
      },
    },
    include: {
      game: {
        select: {
          id: true,
          title: true,
          imageUrl: true,
          playTimeMinutes: true,
        },
      },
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
 * Lists public gaming sessions with optional filters.
 */
export async function getSessions(req: Request, res: Response): Promise<void> {
  const { search, gameId, locationType, status, experienceLevel } = req.query;

  const whereClause: {
    isPublic: boolean;
    gameId?: string;
    locationType?: SessionLocationType;
    status?: SessionStatus;
    experienceLevel?: ExperienceLevel;
    OR?: Array<{
      title?: { contains: string; mode: 'insensitive' };
      description?: { contains: string; mode: 'insensitive' };
      location?: { contains: string; mode: 'insensitive' };
    }>;
  } = {
    isPublic: true,
  };

  if (typeof gameId === 'string' && gameId.trim() !== '') {
    whereClause.gameId = gameId.trim();
  }

  if (typeof locationType === 'string' && ['OFFLINE', 'ONLINE'].includes(locationType)) {
    whereClause.locationType = locationType as SessionLocationType;
  }

  if (
    typeof status === 'string' &&
    ['OPEN', 'FULL', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].includes(status)
  ) {
    whereClause.status = status as SessionStatus;
  }

  if (
    typeof experienceLevel === 'string' &&
    ['ALL', 'BEGINNER', 'EXPERIENCED', 'COMPETITIVE'].includes(experienceLevel)
  ) {
    whereClause.experienceLevel = experienceLevel as ExperienceLevel;
  }

  if (typeof search === 'string' && search.trim() !== '') {
    const s = search.trim();
    whereClause.OR = [
      { title: { contains: s, mode: 'insensitive' } },
      { description: { contains: s, mode: 'insensitive' } },
      { location: { contains: s, mode: 'insensitive' } },
    ];
  }

  const sessions = await prisma.gameSession.findMany({
    where: whereClause,
    include: {
      game: {
        select: {
          id: true,
          title: true,
          imageUrl: true,
          playTimeMinutes: true,
        },
      },
      host: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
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
      startTime: 'asc',
    },
  });

  res.json({
    total: sessions.length,
    sessions,
  });
}

/**
 * Retrieves all gaming sessions created and hosted by the authenticated user.
 * Includes both public and private sessions, along with inviteCodes.
 */
export async function getMyHostedSessions(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const sessions = await prisma.gameSession.findMany({
    where: {
      hostId: userId,
    },
    include: {
      game: {
        select: {
          id: true,
          title: true,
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
          joinedAt: 'asc',
        },
      },
      _count: {
        select: {
          messages: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  res.json({
    total: sessions.length,
    sessions,
  });
}

/**
 * Retrieves all gaming sessions where the authenticated user participates (hosted or joined).
 */
export async function getMySessions(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { filter } = req.query; // 'hosted' | 'joined' | 'all'

  let whereClause: any = {};

  if (filter === 'hosted') {
    whereClause = { hostId: userId };
  } else if (filter === 'joined') {
    whereClause = {
      participants: {
        some: {
          userId,
          role: 'PLAYER',
        },
      },
    };
  } else {
    // Default: all sessions user is part of
    whereClause = {
      participants: {
        some: {
          userId,
        },
      },
    };
  }

  const sessions = await prisma.gameSession.findMany({
    where: whereClause,
    include: {
      game: {
        select: {
          id: true,
          title: true,
          imageUrl: true,
          playTimeMinutes: true,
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
      _count: {
        select: {
          messages: true,
        },
      },
    },
    orderBy: {
      startTime: 'asc',
    },
  });

  res.json({
    total: sessions.length,
    sessions,
  });
}

/**
 * Retrieves details of a specific session by ID or Invite Code.
 */
export async function getSessionById(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'Session identifier is required.' });
    return;
  }

  // Lookup either by UUID or by inviteCode
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

  const session = await prisma.gameSession.findFirst({
    where: isUuid ? { id } : { inviteCode: id.toUpperCase() },
    include: {
      game: true,
      host: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
          bio: true,
        },
      },
      participants: {
        include: {
          user: {
            select: {
              id: true,
              username: true,
              avatarUrl: true,
              bio: true,
            },
          },
        },
        orderBy: {
          joinedAt: 'asc',
        },
      },
      _count: {
        select: {
          messages: true,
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
 * Allows an authenticated user to join a session.
 */
export async function joinSession(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'Session ID is required.' });
    return;
  }

  const session = await prisma.gameSession.findUnique({
    where: { id },
    include: {
      participants: true,
    },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
    return;
  }

  if (session.status !== 'OPEN') {
    res.status(400).json({ error: `Cannot join session with status "${session.status}".` });
    return;
  }

  const alreadyJoined = session.participants.some((p) => p.userId === userId);
  if (alreadyJoined) {
    res.status(409).json({ error: 'You have already joined this session.' });
    return;
  }

  if (session.participants.length >= session.maxPlayers) {
    res.status(400).json({ error: 'Session has reached maximum player capacity.' });
    return;
  }

  const participant = await prisma.sessionParticipant.create({
    data: {
      sessionId: session.id,
      userId,
      role: 'PLAYER',
      status: 'JOINED',
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
        },
      },
    },
  });

  // Automatically mark session as FULL if maximum reached
  if (session.participants.length + 1 >= session.maxPlayers) {
    await prisma.gameSession.update({
      where: { id: session.id },
      data: { status: 'FULL' },
    });
  }

  res.status(200).json({
    message: 'Successfully joined the session.',
    participant,
  });
}

/**
 * Allows a participant to leave a session.
 */
export async function leaveSession(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'Session ID is required.' });
    return;
  }

  const participant = await prisma.sessionParticipant.findUnique({
    where: {
      sessionId_userId: {
        sessionId: id,
        userId,
      },
    },
  });

  if (!participant) {
    res.status(404).json({ error: 'You are not a participant of this session.' });
    return;
  }

  if (participant.role === 'HOST') {
    res.status(400).json({
      error: 'Host cannot leave the session. Please cancel the session or assign a new host.',
    });
    return;
  }

  await prisma.sessionParticipant.delete({
    where: {
      sessionId_userId: {
        sessionId: id,
        userId,
      },
    },
  });

  // Re-open session if it was previously marked FULL
  await prisma.gameSession.update({
    where: { id },
    data: { status: 'OPEN' },
  });

  res.json({ message: 'You have left the session.' });
}

/**
 * Allows the session host or an administrator to remove (kick) a participant from the session.
 */
export async function kickParticipant(req: Request, res: Response): Promise<void> {
  const currentUserId = req.user!.id;
  const currentUserRole = req.user!.role;
  const { id: sessionId, userId: targetUserId } = req.params;

  if (!sessionId || typeof sessionId !== 'string') {
    res.status(400).json({ error: 'A valid Session ID is required.' });
    return;
  }

  if (!targetUserId || typeof targetUserId !== 'string') {
    res.status(400).json({ error: 'A valid User ID to remove is required.' });
    return;
  }

  const session = await prisma.gameSession.findUnique({
    where: { id: sessionId },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
    return;
  }

  // Only the host or an administrator can kick participants
  if (session.hostId !== currentUserId && currentUserRole !== 'ADMIN') {
    res.status(403).json({ error: 'Only the session host or an administrator can remove players.' });
    return;
  }

  // Cannot kick the host
  if (targetUserId === session.hostId) {
    res.status(400).json({ error: 'Cannot remove the host from the session.' });
    return;
  }

  const participant = await prisma.sessionParticipant.findUnique({
    where: {
      sessionId_userId: {
        sessionId,
        userId: targetUserId,
      },
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
        },
      },
    },
  });

  if (!participant) {
    res.status(404).json({ error: 'User is not a participant of this session.' });
    return;
  }

  await prisma.sessionParticipant.delete({
    where: {
      sessionId_userId: {
        sessionId,
        userId: targetUserId,
      },
    },
  });

  // If the session was previously marked FULL, re-open it since a spot was freed
  if (session.status === 'FULL') {
    await prisma.gameSession.update({
      where: { id: sessionId },
      data: { status: 'OPEN' },
    });
  }

  // Broadcast real-time kick event to the session room
  getIO()?.to(`session:${sessionId}`).emit('session:playerKicked', {
    userId: targetUserId,
    username: participant.user.username,
    kickedBy: currentUserId,
    timestamp: new Date().toISOString(),
  });

  res.json({
    message: `Player ${participant.user.username} has been removed from the session.`,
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

  res.json({
    message: `Session status updated to ${status}.`,
    session: updatedSession,
  });
}

/**
 * Updates the interactive real-time gameState (for plugins and scoreboards).
 */
export async function updateGameState(
  req: Request<{ id: string }, {}, UpdateGameStateInput>,
  res: Response
): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;
  const { gameState } = req.body;

  const participant = await prisma.sessionParticipant.findUnique({
    where: {
      sessionId_userId: {
        sessionId: id,
        userId,
      },
    },
  });

  if (!participant) {
    res.status(403).json({ error: 'Only joined participants can interact with game state.' });
    return;
  }

  const session = await prisma.gameSession.update({
    where: { id },
    data: { gameState },
  });

  // Broadcast real-time state update to all connected players in the session room
  getIO()?.to(`session:${id}`).emit('game:stateChanged', {
    gameState: session.gameState,
    updatedBy: userId,
    timestamp: new Date().toISOString(),
  });

  res.json({
    message: 'Game state updated successfully.',
    gameState: session.gameState,
  });
}

/**
 * Concludes a session and records final match results/scores.
 */
export async function finishSession(
  req: Request<{ id: string }, {}, FinishSessionInput>,
  res: Response
): Promise<void> {
  const userId = req.user!.id;
  const userRole = req.user!.role;
  const { id } = req.params;
  const { results } = req.body;

  const session = await prisma.gameSession.findUnique({
    where: { id },
    include: { participants: true },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
    return;
  }

  if (session.hostId !== userId && userRole !== 'ADMIN') {
    res.status(403).json({ error: 'Only the host or admin can finish the session.' });
    return;
  }

  // Record individual participant scores/winners if provided
  if (results && results.length > 0) {
    for (const resItem of results) {
      await prisma.sessionParticipant.updateMany({
        where: {
          sessionId: id,
          userId: resItem.userId,
        },
        data: {
          score: resItem.score ?? null,
          isWinner: resItem.isWinner ?? false,
        },
      });
    }
  }

  const completedSession = await prisma.gameSession.update({
    where: { id },
    data: {
      status: 'COMPLETED',
      endTime: new Date(),
    },
    include: {
      game: true,
      participants: {
        include: {
          user: {
            select: { id: true, username: true, avatarUrl: true },
          },
        },
      },
    },
  });

  res.json({
    message: 'Session completed and match results recorded.',
    session: completedSession,
  });
}

/**
 * Retrieves chat history for a session.
 */
export async function getSessionMessages(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'Session ID is required.' });
    return;
  }

  const messages = await prisma.sessionMessage.findMany({
    where: { sessionId: id },
    include: {
      sender: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
        },
      },
    },
    orderBy: {
      createdAt: 'asc',
    },
    take: 100,
  });

  res.json({
    total: messages.length,
    messages,
  });
}

/**
 * Posts a chat message in the session channel.
 */
export async function postSessionMessage(
  req: Request<{ id: string }, {}, CreateSessionMessageInput>,
  res: Response
): Promise<void> {
  const senderId = req.user!.id;
  const { id: sessionId } = req.params;
  const { content } = req.body;

  // Check if sender is a participant
  const participant = await prisma.sessionParticipant.findUnique({
    where: {
      sessionId_userId: {
        sessionId,
        userId: senderId,
      },
    },
  });

  if (!participant) {
    res.status(403).json({ error: 'You must be a participant of this session to send messages.' });
    return;
  }

  const message = await prisma.sessionMessage.create({
    data: {
      sessionId,
      senderId,
      content,
    },
    include: {
      sender: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
        },
      },
    },
  });

  // Broadcast real-time message to everyone in the session chat room
  getIO()?.to(`session:${sessionId}`).emit('chat:newMessage', message);

  res.status(201).json({
    message: 'Message posted successfully.',
    chatMessage: message,
  });
}

/**
 * Retrieves WebRTC call connection parameters (ICE / STUN servers) and active video call participants for a gaming session.
 */
export async function getSessionCallInfo(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id: sessionId } = req.params;

  if (!sessionId || typeof sessionId !== 'string') {
    res.status(400).json({ error: 'Session ID is required.' });
    return;
  }

  const session = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      title: true,
      status: true,
      locationType: true,
      participants: {
        select: {
          userId: true,
          role: true,
        },
      },
    },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
    return;
  }

  // Ensure requesting user is a participant of this session
  const isParticipant = session.participants.some((p) => p.userId === userId);
  if (!isParticipant) {
    res.status(403).json({ error: 'You must be a session participant to access video call credentials.' });
    return;
  }

  const activeParticipants = getCallParticipants(sessionId);

  res.json({
    sessionId: session.id,
    sessionTitle: session.title,
    locationType: session.locationType,
    iceServers: DEFAULT_ICE_SERVERS,
    activeParticipants,
    activeCallCount: activeParticipants.length,
    socketEvents: {
      joinCall: 'webrtc:joinCall',
      leaveCall: 'webrtc:leaveCall',
      offer: 'webrtc:offer',
      answer: 'webrtc:answer',
      iceCandidate: 'webrtc:iceCandidate',
      mediaState: 'webrtc:mediaState',
      events: {
        userJoinedCall: 'webrtc:userJoinedCall',
        userLeftCall: 'webrtc:userLeftCall',
        mediaStateChanged: 'webrtc:mediaStateChanged',
      },
    },
  });
}


