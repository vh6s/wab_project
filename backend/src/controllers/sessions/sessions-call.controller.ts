import type { Request, Response } from 'express';
import { prisma } from '../../db.js';
import { DEFAULT_ICE_SERVERS, getCallParticipants } from '../../realtime/socket.js';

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

