import { Server as SocketIOServer, Socket } from 'socket.io';
import type { Server as HTTPServer } from 'http';
import jwt from 'jsonwebtoken';
import { prisma } from '../db.js';
import type { AuthUser } from '../types/express.d.ts';

const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-me';

let io: SocketIOServer | null = null;

export interface AuthenticatedSocket extends Socket {
  data: {
    user: AuthUser;
  };
}

/**
 * Initializes Socket.io on the HTTP server with JWT authentication and room handlers.
 */
export function setupSocketIO(server: HTTPServer): SocketIOServer {
  io = new SocketIOServer(server, {
    cors: {
      origin: ['http://localhost:3000', 'http://localhost:5173'],
      credentials: true,
    },
  });

  // Middleware: Authenticate socket connections using JWT token
  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.replace('Bearer ', '');

    if (!token) {
      return next(new Error('Authentication error: Missing JWT token.'));
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET) as AuthUser;
      socket.data.user = decoded;
      next();
    } catch (_err) {
      return next(new Error('Authentication error: Invalid or expired token.'));
    }
  });

  io.on('connection', (rawSocket) => {
    const socket = rawSocket as AuthenticatedSocket;
    const user = socket.data.user;

    console.log(`🔌 [Socket.io] User connected: ${user.email} (Socket ID: ${socket.id})`);

    // 1. Join a game session room
    socket.on('session:join', async ({ sessionId }: { sessionId: string }) => {
      if (!sessionId) return;

      const roomName = `session:${sessionId}`;
      socket.join(roomName);
      console.log(`👤 User ${user.email} joined room ${roomName}`);

      // Notify others in the room that a player joined
      socket.to(roomName).emit('session:playerConnected', {
        userId: user.id,
        email: user.email,
        timestamp: new Date().toISOString(),
      });
    });

    // 2. Leave a game session room
    socket.on('session:leave', ({ sessionId }: { sessionId: string }) => {
      if (!sessionId) return;

      const roomName = `session:${sessionId}`;
      socket.leave(roomName);
      console.log(`👋 User ${user.email} left room ${roomName}`);

      socket.to(roomName).emit('session:playerDisconnected', {
        userId: user.id,
        email: user.email,
        timestamp: new Date().toISOString(),
      });
    });

    // 3. Real-time chat message in session
    socket.on(
      'chat:send',
      async (
        { sessionId, content }: { sessionId: string; content: string },
        callback?: (response: { status: string; message?: any; error?: string }) => void
      ) => {
        try {
          if (!sessionId || !content || content.trim() === '') {
            if (callback) callback({ status: 'error', error: 'Content cannot be empty.' });
            return;
          }

          // Verify user is a participant of this session
          const participant = await prisma.sessionParticipant.findUnique({
            where: {
              sessionId_userId: {
                sessionId,
                userId: user.id,
              },
            },
          });

          if (!participant) {
            if (callback) callback({ status: 'error', error: 'You are not a participant of this session.' });
            return;
          }

          // Save message to PostgreSQL
          const savedMessage = await prisma.sessionMessage.create({
            data: {
              sessionId,
              senderId: user.id,
              content: content.trim(),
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

          // Broadcast to everyone in the room in real-time (< 10ms)
          io?.to(`session:${sessionId}`).emit('chat:newMessage', savedMessage);

          if (callback) callback({ status: 'ok', message: savedMessage });
        } catch (err: any) {
          console.error('[Socket.io] Chat error:', err);
          if (callback) callback({ status: 'error', error: 'Internal server error.' });
        }
      }
    );

    // 4. Real-time game state update (interactive plugin boards / dashboards)
    socket.on(
      'game:updateState',
      async (
        { sessionId, gameState }: { sessionId: string; gameState: Record<string, any> },
        callback?: (response: { status: string; error?: string }) => void
      ) => {
        try {
          if (!sessionId || !gameState) {
            if (callback) callback({ status: 'error', error: 'Invalid game state.' });
            return;
          }

          const participant = await prisma.sessionParticipant.findUnique({
            where: {
              sessionId_userId: {
                sessionId,
                userId: user.id,
              },
            },
          });

          if (!participant) {
            if (callback) callback({ status: 'error', error: 'Only participants can update game state.' });
            return;
          }

          // Persist updated gameState in DB
          await prisma.gameSession.update({
            where: { id: sessionId },
            data: { gameState },
          });

          // Broadcast state to all other players in the session
          socket.to(`session:${sessionId}`).emit('game:stateChanged', {
            gameState,
            updatedBy: user.id,
            timestamp: new Date().toISOString(),
          });

          if (callback) callback({ status: 'ok' });
        } catch (err: any) {
          console.error('[Socket.io] Game state error:', err);
          if (callback) callback({ status: 'error', error: 'Failed to update game state.' });
        }
      }
    );

    socket.on('disconnect', () => {
      console.log(`🔌 [Socket.io] User disconnected: ${user.email}`);
    });
  });

  return io;
}

/**
 * Returns the active Socket.io instance to broadcast events from REST controllers if needed.
 */
export function getIO(): SocketIOServer | null {
  return io;
}

