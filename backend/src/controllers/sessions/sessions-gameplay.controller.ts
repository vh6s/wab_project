import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../../db.js';
import { getIO } from '../../realtime/socket.js';
import { syncTournamentMatchFromSession } from '../../services/tournaments/tournament-session-sync.service.js';
import type {
  UpdateGameStateInput,
  FinishSessionInput,
  SetTurnInput,
} from '../../schemas/sessions.schema.js';

export interface SessionTurnParticipant {
  userId: string;
  username: string;
  avatarUrl: string | null;
}

export interface SessionTurnState {
  currentUserId: string;
  currentUsername: string;
  roundNumber: number;
  turnIndex: number;
  turnOrder: SessionTurnParticipant[];
  turnStartedAt: string;
  turnTimeoutSeconds?: number;
}

export function buildDefaultTurnState(
  participants: { userId: string; role: string; user: { id: string; username: string; avatarUrl: string | null } }[],
  hostId: string
): SessionTurnState {
  const sorted = [...participants].sort((a, b) => {
    if (a.userId === hostId) return -1;
    if (b.userId === hostId) return 1;
    return a.user.username.localeCompare(b.user.username);
  });

  const turnOrder: SessionTurnParticipant[] = sorted.map((p) => ({
    userId: p.user.id,
    username: p.user.username,
    avatarUrl: p.user.avatarUrl,
  }));

  const active = turnOrder[0] || { userId: hostId, username: 'Host', avatarUrl: null };

  return {
    currentUserId: active.userId,
    currentUsername: active.username,
    roundNumber: 1,
    turnIndex: 0,
    turnOrder,
    turnStartedAt: new Date().toISOString(),
  };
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

  const existingSession = await prisma.gameSession.findUnique({
    where: { id },
    select: { gameState: true },
  });

  if (!existingSession) {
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
    res.status(403).json({ error: 'Only joined participants can interact with game state.' });
    return;
  }

  const current = (existingSession.gameState && typeof existingSession.gameState === 'object')
    ? (existingSession.gameState as Record<string, unknown>)
    : {};

  const mergedState = {
    ...current,
    ...gameState,
  };

  const session = await prisma.gameSession.update({
    where: { id },
    data: {
      gameState: mergedState as unknown as Prisma.InputJsonValue,
    },
  });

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

  const completedSession = await prisma.$transaction(async (tx) => {
    if (results && results.length > 0) {
      for (const resItem of results) {
        await tx.sessionParticipant.updateMany({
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

    return tx.gameSession.update({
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
  });

  const room = getIO()?.to(`session:${id}`);
  room?.emit('session:finished', {
    sessionId: id,
    session: completedSession,
    finishedBy: userId,
    timestamp: new Date().toISOString(),
  });
  room?.emit('session:statusChanged', {
    sessionId: id,
    status: completedSession.status,
    updatedBy: userId,
    timestamp: new Date().toISOString(),
  });

  if (results && results.length > 0) {
    await syncTournamentMatchFromSession(id, results);
  }

  res.json({
    message: 'Session completed and match results recorded.',
    session: completedSession,
  });
}

/**
 * Retrieves the current turn state of the gaming session.
 */
export async function getSessionTurn(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { id: sessionId } = req.params;

  if (!sessionId || typeof sessionId !== 'string') {
    res.status(400).json({ error: 'Session ID is required.' });
    return;
  }

  const session = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    include: {
      participants: {
        include: {
          user: {
            select: { id: true, username: true, avatarUrl: true },
          },
        },
      },
    },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
    return;
  }

  const rawState = (session.gameState && typeof session.gameState === 'object')
    ? (session.gameState as Record<string, unknown>)
    : {};

  let turnState: SessionTurnState = (rawState.turn as SessionTurnState | undefined) || buildDefaultTurnState(session.participants, session.hostId);

  if (!turnState || !turnState.turnOrder || turnState.turnOrder.length === 0) {
    turnState = buildDefaultTurnState(session.participants, session.hostId);
  } else {
    // If new players have joined, ensure they appear in the turnOrder
    const existingIds = new Set(turnState.turnOrder.map((p) => p.userId));
    const missing = session.participants.filter((p) => !existingIds.has(p.userId));
    if (missing.length > 0) {
      const addedParticipants: SessionTurnParticipant[] = missing.map((p) => ({
        userId: p.user.id,
        username: p.user.username,
        avatarUrl: p.user.avatarUrl,
      }));
      turnState = {
        ...turnState,
        turnOrder: [...turnState.turnOrder, ...addedParticipants],
      };
      await prisma.gameSession.update({
        where: { id: sessionId },
        data: {
          gameState: {
            ...rawState,
            turn: turnState,
          } as unknown as Prisma.InputJsonValue,
        },
      });
    }
  }

  const isHost = session.hostId === userId;
  const isAdmin = req.user!.role === 'ADMIN';
  const isParticipant = session.participants.some((p) => p.userId === userId);
  const isMyTurn = turnState.currentUserId === userId;

  res.json({
    sessionId: session.id,
    turn: turnState,
    isMyTurn,
    canPassTurn: isParticipant || isHost || isAdmin,
    currentRound: turnState.roundNumber,
    isPaused: Boolean(rawState.isPaused),
  });
}

/**
 * Advances the session turn to the next player in order.
 * Accessible by: The active player on turn, the session host, or an admin.
 */
export async function nextSessionTurn(req: Request, res: Response): Promise<void> {
  const currentUserId = req.user!.id;
  const currentUserRole = req.user!.role;
  const { id: sessionId } = req.params;

  if (!sessionId || typeof sessionId !== 'string') {
    res.status(400).json({ error: 'Session ID is required.' });
    return;
  }

  const session = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    include: {
      participants: {
        include: {
          user: {
            select: { id: true, username: true, avatarUrl: true },
          },
        },
      },
    },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
    return;
  }

  if (session.status !== 'IN_PROGRESS' && session.status !== 'OPEN') {
    res.status(400).json({ error: `Cannot advance turn when session is in status ${session.status}.` });
    return;
  }

  if (session.participants.length === 0) {
    res.status(400).json({ error: 'Cannot advance turn in an empty session.' });
    return;
  }

  const rawState = (session.gameState && typeof session.gameState === 'object')
    ? (session.gameState as Record<string, unknown>)
    : {};

  if (Boolean(rawState.isPaused)) {
    res.status(400).json({ error: 'Hra je momentálně pozastavena. Pro pokračování v tazích nejprve obnovte hru.' });
    return;
  }

  let turnState: SessionTurnState = (rawState.turn as SessionTurnState | undefined) || buildDefaultTurnState(session.participants, session.hostId);

  if (!turnState || !turnState.turnOrder || turnState.turnOrder.length === 0) {
    turnState = buildDefaultTurnState(session.participants, session.hostId);
  }

  const isCurrentPlayer = turnState.currentUserId === currentUserId;
  const isHost = session.hostId === currentUserId;
  const isAdmin = currentUserRole === 'ADMIN';
  const isParticipant = session.participants.some((p) => p.userId === currentUserId);

  if (!isCurrentPlayer && !isHost && !isAdmin && !isParticipant) {
    res.status(403).json({
      error: `Pouze účastníci sezení nebo hostitel mohou posouvat tahy.`,
    });
    return;
  }

  const nextIndex = (turnState.turnIndex + 1) % turnState.turnOrder.length;
  const nextRoundNumber = nextIndex === 0 ? turnState.roundNumber + 1 : turnState.roundNumber;
  const nextPlayer = turnState.turnOrder[nextIndex]!;

  const newTurnState: SessionTurnState = {
    ...turnState,
    turnIndex: nextIndex,
    roundNumber: nextRoundNumber,
    currentUserId: nextPlayer.userId,
    currentUsername: nextPlayer.username,
    turnStartedAt: new Date().toISOString(),
  };

  const updatedGameState: Record<string, unknown> = {
    ...rawState,
    turn: newTurnState,
    game_round: nextRoundNumber,
  };

  await prisma.gameSession.update({
    where: { id: sessionId },
    data: {
      gameState: updatedGameState as unknown as Prisma.InputJsonValue,
    },
  });

  getIO()?.to(`session:${sessionId}`).emit('game:turnChanged', {
    sessionId,
    turn: newTurnState,
    advancedBy: currentUserId,
    reason: isCurrentPlayer ? 'PLAYER_PASSED' : isHost ? 'HOST_SKIPPED' : 'ADMIN_OVERRIDE',
    timestamp: new Date().toISOString(),
  });

  getIO()?.to(`session:${sessionId}`).emit('game:stateChanged', {
    gameState: updatedGameState,
    updatedBy: currentUserId,
    timestamp: new Date().toISOString(),
  });

  res.json({
    message: `Turn advanced to ${nextPlayer.username}.`,
    turn: newTurnState,
  });
}

/**
 * Customizes or overrides turn state (active player, custom order, round number, turn timer).
 * Accessible only by session Host or Admin.
 */
export async function setSessionTurn(
  req: Request<{ id: string }, {}, SetTurnInput>,
  res: Response
): Promise<void> {
  const currentUserId = req.user!.id;
  const currentUserRole = req.user!.role;
  const { id: sessionId } = req.params;
  const { targetUserId, turnOrderUserIds, roundNumber, turnTimeoutSeconds } = req.body;

  if (!sessionId || typeof sessionId !== 'string') {
    res.status(400).json({ error: 'Session ID is required.' });
    return;
  }

  const session = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    include: {
      participants: {
        include: {
          user: {
            select: { id: true, username: true, avatarUrl: true },
          },
        },
      },
    },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
    return;
  }

  const isParticipant = session.participants.some((p) => p.userId === currentUserId);
  if (!isParticipant && session.hostId !== currentUserId && currentUserRole !== 'ADMIN') {
    res.status(403).json({ error: 'Pouze účastníci sezení mohou přepínat tah.' });
    return;
  }

  const rawState = (session.gameState && typeof session.gameState === 'object')
    ? (session.gameState as Record<string, unknown>)
    : {};

  let turnState: SessionTurnState = (rawState.turn as SessionTurnState | undefined) || buildDefaultTurnState(session.participants, session.hostId);

  if (turnOrderUserIds && turnOrderUserIds.length > 0) {
    const participantMap = new Map(session.participants.map((p) => [p.userId, p.user]));
    const newOrder: SessionTurnParticipant[] = [];

    for (const uId of turnOrderUserIds) {
      const u = participantMap.get(uId);
      if (!u) {
        res.status(400).json({ error: `User ID ${uId} is not a joined participant in this session.` });
        return;
      }
      newOrder.push({
        userId: u.id,
        username: u.username,
        avatarUrl: u.avatarUrl,
      });
    }

    turnState.turnOrder = newOrder;
  }

  if (targetUserId) {
    const targetIdx = turnState.turnOrder.findIndex((p) => p.userId === targetUserId);
    if (targetIdx === -1) {
      res.status(400).json({ error: `User ID ${targetUserId} is not in the turn order.` });
      return;
    }
    turnState.turnIndex = targetIdx;
    turnState.currentUserId = turnState.turnOrder[targetIdx]!.userId;
    turnState.currentUsername = turnState.turnOrder[targetIdx]!.username;
    turnState.turnStartedAt = new Date().toISOString();
  }

  if (typeof roundNumber === 'number') {
    turnState.roundNumber = roundNumber;
  }

  if (typeof turnTimeoutSeconds === 'number') {
    turnState.turnTimeoutSeconds = turnTimeoutSeconds;
  }

  await prisma.gameSession.update({
    where: { id: sessionId },
    data: {
      gameState: {
        ...rawState,
        turn: turnState,
      } as unknown as Prisma.InputJsonValue,
    },
  });

  getIO()?.to(`session:${sessionId}`).emit('game:turnChanged', {
    sessionId,
    turn: turnState,
    advancedBy: currentUserId,
    reason: 'CONFIG_UPDATED',
    timestamp: new Date().toISOString(),
  });

  res.json({
    message: 'Turn state updated successfully.',
    turn: turnState,
  });
}

