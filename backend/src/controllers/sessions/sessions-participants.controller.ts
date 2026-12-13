import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../../db.js';
import { getIO } from '../../realtime/socket.js';
import type { TransferHostInput } from '../../schemas/sessions.schema.js';
import type { SessionTurnParticipant, SessionTurnState } from './sessions-gameplay.controller.js';
import {
  checkGroupEventAccess,
  groupBadgeSelect,
} from '../../services/group-activities.service.js';
import { createNotification } from '../../services/notifications.service.js';

/**
 * Type guard verifying an entry inside `turnOrder` matches `SessionTurnParticipant`.
 */
function isTurnParticipant(item: unknown): item is SessionTurnParticipant {
  if (typeof item !== 'object' || item === null) return false;
  const candidate = item as Record<string, unknown>;
  return typeof candidate.userId === 'string' && typeof candidate.username === 'string';
}

/**
 * Removes a departing or kicked user from `gameState.turn.turnOrder` and safely advances
 * `turnIndex` / `currentUserId` when the departing player was currently on turn.
 * Returns `null` when `gameState` has no turn order containing the removed user.
 */
function removeUserFromTurnState(
  rawGameState: Prisma.JsonValue,
  removedUserId: string
): { updatedGameState: Prisma.InputJsonValue; nextTurn?: SessionTurnState } | null {
  if (typeof rawGameState !== 'object' || rawGameState === null || Array.isArray(rawGameState)) {
    return null;
  }

  const rawObj = rawGameState as Record<string, unknown>;
  const rawTurn = rawObj.turn;
  if (typeof rawTurn !== 'object' || rawTurn === null || Array.isArray(rawTurn)) {
    return null;
  }

  const turnObj = rawTurn as Record<string, unknown>;
  if (!Array.isArray(turnObj.turnOrder)) {
    return null;
  }

  const oldOrder = turnObj.turnOrder.filter(isTurnParticipant);
  const removedIdx = oldOrder.findIndex((p) => p.userId === removedUserId);
  if (removedIdx === -1) {
    return null;
  }

  const newOrder = oldOrder.filter((p) => p.userId !== removedUserId);
  if (newOrder.length === 0) {
    const rest = { ...rawObj };
    delete rest.turn;
    return {
      updatedGameState: rest as unknown as Prisma.InputJsonValue,
    };
  }

  const oldIdx = typeof turnObj.turnIndex === 'number' ? turnObj.turnIndex : 0;
  let nextIdx = oldIdx;
  if (removedIdx < oldIdx) {
    nextIdx = Math.max(0, oldIdx - 1);
  } else if (oldIdx >= newOrder.length) {
    nextIdx = 0;
  }

  const nextActivePlayer = newOrder[nextIdx]!;
  const wasActivePlayer = turnObj.currentUserId === removedUserId;

  const nextTurn: SessionTurnState = {
    currentUserId: wasActivePlayer
      ? nextActivePlayer.userId
      : typeof turnObj.currentUserId === 'string'
      ? turnObj.currentUserId
      : nextActivePlayer.userId,
    currentUsername: wasActivePlayer
      ? nextActivePlayer.username
      : typeof turnObj.currentUsername === 'string'
      ? turnObj.currentUsername
      : nextActivePlayer.username,
    roundNumber: typeof turnObj.roundNumber === 'number' ? turnObj.roundNumber : 1,
    turnIndex: nextIdx,
    turnOrder: newOrder,
    turnStartedAt:
      wasActivePlayer || typeof turnObj.turnStartedAt !== 'string'
        ? new Date().toISOString()
        : turnObj.turnStartedAt,
    ...(typeof turnObj.turnTimeoutSeconds === 'number'
      ? { turnTimeoutSeconds: turnObj.turnTimeoutSeconds }
      : {}),
  };

  return {
    updatedGameState: {
      ...rawObj,
      turn: nextTurn,
    } as unknown as Prisma.InputJsonValue,
    nextTurn,
  };
}

/**
 * Allows an authenticated user to join a session as a PLAYER.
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
      group: { select: groupBadgeSelect },
    },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
    return;
  }

  const access = await checkGroupEventAccess({
    group: session.group,
    isPublic: session.isPublic,
    userId,
    userRole: req.user?.role,
    isParticipant: session.participants.some((p) => p.userId === userId),
    notFoundMessage: 'Gaming session not found.',
  });

  if (!access.allowed) {
    res.status(access.status).json({
      error: access.error,
      ...(access.code ? { code: access.code } : {}),
      ...(access.group ? { group: access.group } : {}),
    });
    return;
  }

  if (session.status !== 'OPEN' && session.status !== 'IN_PROGRESS') {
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

  const participant = await prisma.$transaction(async (tx) => {
    const createdParticipant = await tx.sessionParticipant.create({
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

    // Automatically mark an OPEN session as FULL if maximum capacity was reached
    if (session.status === 'OPEN' && session.participants.length + 1 >= session.maxPlayers) {
      await tx.gameSession.update({
        where: { id: session.id },
        data: { status: 'FULL' },
      });
    }

    return createdParticipant;
  });

  // Broadcast real-time participant event to socket room
  getIO()?.to(`session:${session.id}`).emit('session:playerJoined', {
    participant,
    timestamp: new Date().toISOString(),
  });

  if (session.hostId !== userId) {
    await createNotification({
      userId: session.hostId,
      type: 'SESSION_PLAYER_JOINED',
      title: 'Nový hráč u vašeho stolu',
      message: `${participant.user.username} se připojil/a ke stolu „${session.title}“.`,
      sessionId: session.id,
    });
  }

  res.status(201).json({
    message: 'Successfully joined the session.',
    participant,
  });
}

/**
 * Allows an authenticated player to leave a session.
 */
export async function leaveSession(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'Session ID is required.' });
    return;
  }

  const session = await prisma.gameSession.findUnique({
    where: { id },
    select: { id: true, status: true, gameState: true },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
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

  const shouldReopen = session.status === 'FULL';
  const turnPatch = removeUserFromTurnState(session.gameState, userId);

  await prisma.$transaction(async (tx) => {
    await tx.sessionParticipant.delete({
      where: {
        sessionId_userId: {
          sessionId: id,
          userId,
        },
      },
    });

    // Only transition FULL -> OPEN; preserve active IN_PROGRESS or COMPLETED states
    if (shouldReopen || turnPatch) {
      await tx.gameSession.update({
        where: { id },
        data: {
          ...(shouldReopen ? { status: 'OPEN' } : {}),
          ...(turnPatch ? { gameState: turnPatch.updatedGameState } : {}),
        },
      });
    }
  });

  const room = getIO()?.to(`session:${id}`);
  room?.emit('session:playerLeft', {
    userId,
    timestamp: new Date().toISOString(),
  });

  if (turnPatch) {
    if (turnPatch.nextTurn) {
      room?.emit('game:turnChanged', {
        sessionId: id,
        turn: turnPatch.nextTurn,
        advancedBy: userId,
        reason: 'PLAYER_LEFT',
        timestamp: new Date().toISOString(),
      });
    }
    room?.emit('game:stateChanged', {
      gameState: turnPatch.updatedGameState,
      updatedBy: userId,
      timestamp: new Date().toISOString(),
    });
  }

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
    select: { id: true, hostId: true, status: true, gameState: true },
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

  const shouldReopen = session.status === 'FULL';
  const turnPatch = removeUserFromTurnState(session.gameState, targetUserId);

  await prisma.$transaction(async (tx) => {
    await tx.sessionParticipant.delete({
      where: {
        sessionId_userId: {
          sessionId,
          userId: targetUserId,
        },
      },
    });

    if (shouldReopen || turnPatch) {
      await tx.gameSession.update({
        where: { id: sessionId },
        data: {
          ...(shouldReopen ? { status: 'OPEN' } : {}),
          ...(turnPatch ? { gameState: turnPatch.updatedGameState } : {}),
        },
      });
    }
  });

  // Broadcast real-time kick event to the session room
  const room = getIO()?.to(`session:${sessionId}`);
  room?.emit('session:playerKicked', {
    userId: targetUserId,
    username: participant.user.username,
    kickedBy: currentUserId,
    timestamp: new Date().toISOString(),
  });

  if (turnPatch) {
    if (turnPatch.nextTurn) {
      room?.emit('game:turnChanged', {
        sessionId,
        turn: turnPatch.nextTurn,
        advancedBy: currentUserId,
        reason: 'PLAYER_KICKED',
        timestamp: new Date().toISOString(),
      });
    }
    room?.emit('game:stateChanged', {
      gameState: turnPatch.updatedGameState,
      updatedBy: currentUserId,
      timestamp: new Date().toISOString(),
    });
  }

  res.json({
    message: `Player ${participant.user.username} has been removed from the session.`,
  });
}

/**
 * Transfers the HOST role to another active participant in the session.
 */
export async function transferHost(
  req: Request<{ id: string }, {}, TransferHostInput>,
  res: Response
): Promise<void> {
  const currentUserId = req.user!.id;
  const currentUserRole = req.user!.role;
  const { id: sessionId } = req.params;
  const { newHostUserId } = req.body;

  if (!sessionId || typeof sessionId !== 'string') {
    res.status(400).json({ error: 'Session ID is required.' });
    return;
  }

  const session = await prisma.gameSession.findUnique({
    where: { id: sessionId },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
    return;
  }

  if (session.hostId !== currentUserId && currentUserRole !== 'ADMIN') {
    res.status(403).json({ error: 'Only the current host or an administrator can transfer host ownership.' });
    return;
  }

  if (newHostUserId === session.hostId) {
    res.status(400).json({ error: 'The specified user is already the host of this session.' });
    return;
  }

  const targetParticipant = await prisma.sessionParticipant.findUnique({
    where: {
      sessionId_userId: {
        sessionId,
        userId: newHostUserId,
      },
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

  if (!targetParticipant) {
    res.status(404).json({ error: 'Target user is not a participant of this gaming session.' });
    return;
  }

  // Atomically update session.hostId and participant roles
  await prisma.$transaction([
    prisma.gameSession.update({
      where: { id: sessionId },
      data: { hostId: newHostUserId },
    }),
    prisma.sessionParticipant.updateMany({
      where: { sessionId, userId: session.hostId },
      data: { role: 'PLAYER' },
    }),
    prisma.sessionParticipant.updateMany({
      where: { sessionId, userId: newHostUserId },
      data: { role: 'HOST' },
    }),
  ]);

  getIO()?.to(`session:${sessionId}`).emit('session:hostChanged', {
    sessionId,
    previousHostId: session.hostId,
    newHostId: newHostUserId,
    newHostUsername: targetParticipant.user.username,
    transferredBy: currentUserId,
    timestamp: new Date().toISOString(),
  });

  res.json({
    message: `Host role has been transferred to ${targetParticipant.user.username}.`,
    newHostId: newHostUserId,
    newHostUsername: targetParticipant.user.username,
  });
}
