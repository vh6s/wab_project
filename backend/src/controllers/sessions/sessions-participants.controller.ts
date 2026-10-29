import type { Request, Response } from 'express';
import { prisma } from '../../db.js';
import { getIO } from '../../realtime/socket.js';
import type { TransferHostInput } from '../../schemas/sessions.schema.js';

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
    },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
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

  // Broadcast real-time participant event to socket room
  getIO()?.to(`session:${session.id}`).emit('session:playerJoined', {
    participant,
    timestamp: new Date().toISOString(),
  });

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

  getIO()?.to(`session:${id}`).emit('session:playerLeft', {
    userId,
    timestamp: new Date().toISOString(),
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


