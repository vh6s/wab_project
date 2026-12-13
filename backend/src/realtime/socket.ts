import { Server as SocketIOServer, Socket } from 'socket.io';
import type { Server as HTTPServer } from 'http';
import { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import { authenticateAndSyncUser } from '../services/keycloak-auth.service.js';
import type { AuthUser } from '../types/express.d.ts';

let io: SocketIOServer | null = null;

export interface AuthenticatedSocket extends Socket {
  data: {
    user: AuthUser;
  };
}

/**
 * Public STUN servers to assist in WebRTC NAT traversal (ICE negotiation).
 */
export const DEFAULT_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
];

export interface CallParticipant {
  socketId: string;
  userId: string;
  username: string;
  avatarUrl: string | null;
  isAudioMuted: boolean;
  isVideoMuted: boolean;
  isScreenSharing: boolean;
  joinedCallAt: string;
}

/**
 * In-memory registry tracking live WebRTC video call participants per gaming session.
 * Map: sessionId -> Map<socketId, CallParticipant>
 */
const sessionCallParticipants = new Map<string, Map<string, CallParticipant>>();

/**
 * Returns active WebRTC call participants for a given session.
 */
export function getCallParticipants(sessionId: string): CallParticipant[] {
  const participantsMap = sessionCallParticipants.get(sessionId);
  if (!participantsMap) return [];
  return Array.from(participantsMap.values());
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

  // Middleware: Authenticate socket connections using Bearer token (Keycloak OIDC / test JWT)
  io.use(async (socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.replace('Bearer ', '');

    if (!token || typeof token !== 'string') {
      return next(new Error('Authentication error: Missing JWT token.'));
    }

    try {
      const resolvedUser = await authenticateAndSyncUser(token);
      if (!resolvedUser) {
        return next(new Error('Authentication error: User account no longer exists.'));
      }
      if (resolvedUser.isBanned) {
        return next(new Error('Authentication error: Account suspended.'));
      }

      socket.data.user = {
        id: resolvedUser.id,
        email: resolvedUser.email,
        role: resolvedUser.role,
      };
      next();
    } catch (_err) {
      return next(new Error('Authentication error: Invalid or expired token.'));
    }
  });

  io.on('connection', (rawSocket) => {
    const socket = rawSocket as AuthenticatedSocket;
    const user = socket.data.user;

    socket.join(`user:${user.id}`);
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

    socket.on(
      'group:join',
      async (
        payload: { groupId?: unknown },
        callback?: (response: { status: string; error?: string }) => void
      ) => {
        const groupId = payload?.groupId;
        if (typeof groupId !== 'string' || groupId.length === 0) {
          callback?.({ status: 'error', error: 'Group ID is required.' });
          return;
        }

        try {
          const membership = await prisma.groupMember.findUnique({
            where: { groupId_userId: { groupId, userId: user.id } },
            select: { status: true },
          });

          if (!membership || membership.status !== 'JOINED') {
            callback?.({ status: 'error', error: 'Only group members can access the group chat.' });
            return;
          }

          await socket.join(`group:${groupId}`);
          callback?.({ status: 'ok' });
        } catch (error: unknown) {
          console.error('[Socket.io] Group chat join error:', error);
          callback?.({ status: 'error', error: 'Unable to join the group chat.' });
        }
      }
    );

    socket.on('group:leave', (payload: { groupId?: unknown }) => {
      if (typeof payload?.groupId !== 'string' || payload.groupId.length === 0) return;
      socket.leave(`group:${payload.groupId}`);
    });

    // 3. Real-time chat message in session
    socket.on(
      'chat:send',
      async (
        { sessionId, content }: { sessionId: string; content: string },
        callback?: (response: { status: string; message?: unknown; error?: string }) => void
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
        } catch (err: unknown) {
          console.error('[Socket.io] Chat error:', err);
          if (callback) callback({ status: 'error', error: 'Internal server error.' });
        }
      }
    );

    // 4. Real-time game state update (interactive plugin boards / dashboards)
    socket.on(
      'game:updateState',
      async (
        { sessionId, gameState }: { sessionId: string; gameState: Record<string, unknown> },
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
            data: { gameState: gameState as unknown as Prisma.InputJsonValue },
          });

          // Broadcast state to all other players in the session
          socket.to(`session:${sessionId}`).emit('game:stateChanged', {
            gameState,
            updatedBy: user.id,
            timestamp: new Date().toISOString(),
          });

          if (callback) callback({ status: 'ok' });
        } catch (err: unknown) {
          console.error('[Socket.io] Game state error:', err);
          if (callback) callback({ status: 'error', error: 'Failed to update game state.' });
        }
      }
    );

    // 4b. Real-time turn advancement
    socket.on(
      'game:nextTurn',
      async (
        { sessionId }: { sessionId: string },
        callback?: (response: { status: string; turn?: unknown; error?: string }) => void
      ) => {
        try {
          if (!sessionId) {
            if (callback) callback({ status: 'error', error: 'Session ID is required.' });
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
            if (callback) callback({ status: 'error', error: 'Gaming session not found.' });
            return;
          }

          if (session.status !== 'IN_PROGRESS' && session.status !== 'OPEN') {
            if (callback) callback({ status: 'error', error: 'Game is not active.' });
            return;
          }

          const rawState =
            session.gameState && typeof session.gameState === 'object'
              ? (session.gameState as Record<string, unknown>)
              : {};

          let turnState = rawState.turn as {
            currentUserId?: string;
            currentUsername?: string;
            roundNumber?: number;
            turnIndex?: number;
            turnOrder?: Array<{ userId: string; username: string; avatarUrl?: string | null }>;
            turnStartedAt?: string;
          } | undefined;

          if (!turnState || !turnState.turnOrder || turnState.turnOrder.length === 0) {
            const sorted = [...session.participants].sort((a, b) => {
              if (a.userId === session.hostId) return -1;
              if (b.userId === session.hostId) return 1;
              return a.user.username.localeCompare(b.user.username);
            });
            turnState = {
              currentUserId: sorted[0]?.userId || session.hostId,
              currentUsername: sorted[0]?.user.username || 'Host',
              roundNumber: 1,
              turnIndex: 0,
              turnOrder: sorted.map((p) => ({
                userId: p.user.id,
                username: p.user.username,
                avatarUrl: p.user.avatarUrl,
              })),
              turnStartedAt: new Date().toISOString(),
            };
          }

          const turnOrder = turnState.turnOrder;
          const turnIndex = typeof turnState.turnIndex === 'number' ? turnState.turnIndex : 0;
          const roundNumber = typeof turnState.roundNumber === 'number' ? turnState.roundNumber : 1;

          const isCurrent = turnState.currentUserId === user.id;
          const isHost = session.hostId === user.id;
          const isAdmin = user.role === 'ADMIN';

          if (!isCurrent && !isHost && !isAdmin) {
            if (callback) callback({ status: 'error', error: 'Not your turn to pass.' });
            return;
          }

          if (!turnOrder || turnOrder.length === 0) {
            if (callback) callback({ status: 'error', error: 'No players in turn order.' });
            return;
          }

          const nextIndex = (turnIndex + 1) % turnOrder.length;
          const nextRound = nextIndex === 0 ? roundNumber + 1 : roundNumber;
          const nextPlayer = turnOrder[nextIndex]!;

          const newTurn = {
            ...turnState,
            turnIndex: nextIndex,
            roundNumber: nextRound,
            currentUserId: nextPlayer.userId,
            currentUsername: nextPlayer.username,
            turnStartedAt: new Date().toISOString(),
          };

          const updatedGameState: Record<string, unknown> = {
            ...rawState,
            turn: newTurn,
            game_round: nextRound,
          };

          await prisma.gameSession.update({
            where: { id: sessionId },
            data: {
              gameState: updatedGameState as unknown as Prisma.InputJsonValue,
            },
          });

          io?.to(`session:${sessionId}`).emit('game:turnChanged', {
            sessionId,
            turn: newTurn,
            advancedBy: user.id,
            reason: isCurrent ? 'PLAYER_PASSED' : isHost ? 'HOST_SKIPPED' : 'ADMIN_OVERRIDE',
            timestamp: new Date().toISOString(),
          });

          io?.to(`session:${sessionId}`).emit('game:stateChanged', {
            gameState: updatedGameState,
            updatedBy: user.id,
            timestamp: new Date().toISOString(),
          });

          if (callback) callback({ status: 'ok', turn: newTurn });
        } catch (err: unknown) {
          console.error('[Socket.io] nextTurn error:', err);
          if (callback) callback({ status: 'error', error: 'Failed to advance turn.' });
        }
      }
    );

    // =========================================================================
    // 5. WebRTC Peer-to-Peer Video Call & Screen Sharing Signalling
    // =========================================================================

    /**
     * User announces entry into the WebRTC video/voice call for a session.
     */
    socket.on(
      'webrtc:joinCall',
      async (
        payload: {
          sessionId: string;
          isAudioMuted?: boolean;
          isVideoMuted?: boolean;
        },
        callback?: (response: {
          status: string;
          iceServers?: typeof DEFAULT_ICE_SERVERS;
          existingParticipants?: CallParticipant[];
          error?: string;
        }) => void
      ) => {
        try {
          const { sessionId, isAudioMuted = false, isVideoMuted = false } = payload || {};

          if (!sessionId) {
            if (callback) callback({ status: 'error', error: 'Session ID is required.' });
            return;
          }

          // Verify user is a registered participant in this gaming session
          const participant = await prisma.sessionParticipant.findUnique({
            where: {
              sessionId_userId: {
                sessionId,
                userId: user.id,
              },
            },
            include: {
              user: {
                select: {
                  username: true,
                  avatarUrl: true,
                },
              },
            },
          });

          if (!participant) {
            if (callback) {
              callback({
                status: 'error',
                error: 'You must join the session before entering the video call.',
              });
            }
            return;
          }

          // Ensure session room exists in memory registry
          if (!sessionCallParticipants.has(sessionId)) {
            sessionCallParticipants.set(sessionId, new Map());
          }

          const callMap = sessionCallParticipants.get(sessionId)!;

          // Retrieve list of existing peers currently in the call
          const existingParticipants = Array.from(callMap.values());

          const newParticipant: CallParticipant = {
            socketId: socket.id,
            userId: user.id,
            username: participant.user.username,
            avatarUrl: participant.user.avatarUrl,
            isAudioMuted,
            isVideoMuted,
            isScreenSharing: false,
            joinedCallAt: new Date().toISOString(),
          };

          // Register new caller
          callMap.set(socket.id, newParticipant);

          // Join socket.io call room
          socket.join(`session:${sessionId}:call`);

          console.log(
            `📹 [WebRTC] User ${participant.user.username} joined video call in session ${sessionId}`
          );

          // Notify existing participants in the session room that a new peer has joined the call
          socket.to(`session:${sessionId}`).emit('webrtc:userJoinedCall', newParticipant);

          if (callback) {
            callback({
              status: 'ok',
              iceServers: DEFAULT_ICE_SERVERS,
              existingParticipants,
            });
          }
        } catch (err: unknown) {
          console.error('[WebRTC] joinCall error:', err);
          if (callback) callback({ status: 'error', error: 'Failed to join video call.' });
        }
      }
    );

    /**
     * Relays a WebRTC SDP Offer to a specific peer socket.
     */
    socket.on(
      'webrtc:offer',
      (payload: {
        targetSocketId: string;
        sdp: unknown;
      }) => {
        const { targetSocketId, sdp } = payload || {};
        if (!targetSocketId || !sdp) return;

        io?.to(targetSocketId).emit('webrtc:offer', {
          fromSocketId: socket.id,
          fromUserId: user.id,
          sdp,
        });
      }
    );

    /**
     * Relays a WebRTC SDP Answer back to the initiating peer socket.
     */
    socket.on(
      'webrtc:answer',
      (payload: {
        targetSocketId: string;
        sdp: unknown;
      }) => {
        const { targetSocketId, sdp } = payload || {};
        if (!targetSocketId || !sdp) return;

        io?.to(targetSocketId).emit('webrtc:answer', {
          fromSocketId: socket.id,
          fromUserId: user.id,
          sdp,
        });
      }
    );

    /**
     * Relays ICE candidates between negotiating peers.
     */
    socket.on(
      'webrtc:iceCandidate',
      (payload: {
        targetSocketId: string;
        candidate: unknown;
      }) => {
        const { targetSocketId, candidate } = payload || {};
        if (!targetSocketId || !candidate) return;

        io?.to(targetSocketId).emit('webrtc:iceCandidate', {
          fromSocketId: socket.id,
          candidate,
        });
      }
    );

    /**
     * Syncs audio mute, camera toggle, or screen share status with all call members.
     */
    socket.on(
      'webrtc:mediaState',
      (payload: {
        sessionId: string;
        isAudioMuted?: boolean;
        isVideoMuted?: boolean;
        isScreenSharing?: boolean;
      }) => {
        const { sessionId, isAudioMuted, isVideoMuted, isScreenSharing } = payload || {};
        if (!sessionId) return;

        const callMap = sessionCallParticipants.get(sessionId);
        if (callMap && callMap.has(socket.id)) {
          const current = callMap.get(socket.id)!;
          if (typeof isAudioMuted === 'boolean') current.isAudioMuted = isAudioMuted;
          if (typeof isVideoMuted === 'boolean') current.isVideoMuted = isVideoMuted;
          if (typeof isScreenSharing === 'boolean') current.isScreenSharing = isScreenSharing;

          socket.to(`session:${sessionId}`).emit('webrtc:mediaStateChanged', {
            socketId: socket.id,
            userId: user.id,
            isAudioMuted: current.isAudioMuted,
            isVideoMuted: current.isVideoMuted,
            isScreenSharing: current.isScreenSharing,
          });
        }
      }
    );

    /**
     * User leaves the video call without necessarily leaving the gaming session.
     */
    socket.on('webrtc:leaveCall', ({ sessionId }: { sessionId: string }) => {
      if (!sessionId) return;

      const callMap = sessionCallParticipants.get(sessionId);
      if (callMap && callMap.has(socket.id)) {
        callMap.delete(socket.id);
        socket.leave(`session:${sessionId}:call`);

        console.log(`📹 [WebRTC] User ${user.email} left video call in session ${sessionId}`);

        socket.to(`session:${sessionId}`).emit('webrtc:userLeftCall', {
          socketId: socket.id,
          userId: user.id,
        });

        if (callMap.size === 0) {
          sessionCallParticipants.delete(sessionId);
        }
      }
    });

    // Handle user disconnect (clean up active calls across all sessions)
    socket.on('disconnect', () => {
      console.log(`🔌 [Socket.io] User disconnected: ${user.email}`);

      for (const [sessionId, callMap] of sessionCallParticipants.entries()) {
        if (callMap.has(socket.id)) {
          callMap.delete(socket.id);

          io?.to(`session:${sessionId}`).emit('webrtc:userLeftCall', {
            socketId: socket.id,
            userId: user.id,
          });

          if (callMap.size === 0) {
            sessionCallParticipants.delete(sessionId);
          }
        }
      }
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

export function revokeGroupChatAccess(groupId: string, userId: string): void {
  if (!io) return;

  const roomName = `group:${groupId}`;
  for (const rawSocket of io.sockets.sockets.values()) {
    const socket = rawSocket as AuthenticatedSocket;
    if (socket.data.user.id === userId && socket.rooms.has(roomName)) {
      socket.leave(roomName);
      socket.emit('group:chat:accessRevoked', { groupId });
    }
  }
}


