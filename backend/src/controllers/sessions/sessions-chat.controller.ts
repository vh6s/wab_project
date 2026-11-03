import type { Request, Response } from 'express';
import { prisma } from '../../db.js';
import { getIO } from '../../realtime/socket.js';
import type { CreateSessionMessageInput } from '../../schemas/sessions.schema.js';

/**
 * Retrieves chat history for a session.
 */
export async function getSessionMessages(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'Session ID is required.' });
    return;
  }

  const session = await prisma.gameSession.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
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

  const session = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    select: { id: true },
  });

  if (!session) {
    res.status(404).json({ error: 'Gaming session not found.' });
    return;
  }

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

