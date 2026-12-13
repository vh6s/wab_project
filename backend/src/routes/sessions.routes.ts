import { Router } from 'express';
import {
  createSession,
  getSessions,
  getMyHostedSessions,
  getMySessions,
  getSessionById,
  joinSession,
  leaveSession,
  kickParticipant,
  deleteSession,
  updateSessionStatus,
  updateGameState,
  finishSession,
  getSessionMessages,
  postSessionMessage,
  getSessionCallInfo,
  getSessionTurn,
  nextSessionTurn,
  setSessionTurn,
  transferHost,
} from '../controllers/sessions.controller.js';
import { validate } from '../middlewares/validate.js';
import { authenticate, optionalAuthenticate } from '../middlewares/auth.js';
import {
  createSessionSchema,
  updateSessionStatusSchema,
  updateGameStateSchema,
  createSessionMessageSchema,
  finishSessionSchema,
  setTurnSchema,
  transferHostSchema,
} from '../schemas/sessions.schema.js';

const router = Router();

/**
 * @openapi
 * /api/sessions:
 *   post:
 *     tags:
 *       - Sessions
 *     summary: Create a new gaming session
 *     description: Creates a public or private gaming session/meetup. The creator is automatically registered as the HOST participant.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - gameId
 *               - startTime
 *             properties:
 *               title:
 *                 type: string
 *                 example: "Saturday Evening Dune: Imperium"
 *               description:
 *                 type: string
 *                 example: Looking for 2 experienced players to join us at Bohemia Boards cafe.
 *               gameId:
 *                 type: string
 *                 format: uuid
 *                 example: d290f1ee-6c54-4b01-90e6-d701748f0851
 *               startTime:
 *                 type: string
 *                 format: date-time
 *                 example: 2026-11-05T18:00:00.000Z
 *               locationType:
 *                 type: string
 *                 enum: [OFFLINE, ONLINE]
 *                 default: OFFLINE
 *               location:
 *                 type: string
 *                 example: Bohemia Boards & Brews, Prague
 *               minPlayers:
 *                 type: integer
 *                 default: 2
 *               maxPlayers:
 *                 type: integer
 *                 default: 4
 *               isPublic:
 *                 type: boolean
 *                 default: true
 *                 description: If false, session is hidden from search and only accessible via invite code
 *               experienceLevel:
 *                 type: string
 *                 enum: [ALL, BEGINNER, EXPERIENCED, COMPETITIVE]
 *                 default: ALL
 *     responses:
 *       201:
 *         description: Session created successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Selected board game not found
 */
router.post('/', authenticate, validate({ body: createSessionSchema }), createSession);

/**
 * @openapi
 * /api/sessions:
 *   get:
 *     tags:
 *       - Sessions
 *     summary: List public gaming sessions
 *     description: Retrieves a list of open and upcoming public gaming sessions with optional filters.
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search query matching title, description, or location
 *       - in: query
 *         name: gameId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by specific board game UUID
 *       - in: query
 *         name: locationType
 *         schema:
 *           type: string
 *           enum: [OFFLINE, ONLINE]
 *         description: Filter by physical or online meetup
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [OPEN, FULL, IN_PROGRESS, COMPLETED, CANCELLED]
 *         description: Filter by session status
 *       - in: query
 *         name: experienceLevel
 *         schema:
 *           type: string
 *           enum: [ALL, BEGINNER, EXPERIENCED, COMPETITIVE]
 *         description: Filter by required experience level
 *     responses:
 *       200:
 *         description: List of gaming sessions
 */
router.get('/', optionalAuthenticate, getSessions);

/**
 * @openapi
 * /api/sessions/my/hosted:
 *   get:
 *     tags:
 *       - Sessions
 *     summary: Get sessions hosted by current user
 *     description: Retrieves all gaming sessions created and hosted by the currently authenticated user. Includes both public and private sessions along with their invite codes.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of hosted sessions
 *       401:
 *         description: Unauthorized
 */
router.get('/my/hosted', authenticate, getMyHostedSessions);

/**
 * @openapi
 * /api/sessions/my:
 *   get:
 *     tags:
 *       - Sessions
 *     summary: Get my participating sessions
 *     description: Retrieves all sessions where the authenticated user is a participant (either hosted or joined).
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: filter
 *         schema:
 *           type: string
 *           enum: [all, hosted, joined]
 *           default: all
 *         description: Filter between sessions you hosted, joined as a player, or all
 *     responses:
 *       200:
 *         description: List of sessions
 *       401:
 *         description: Unauthorized
 */
router.get('/my', authenticate, getMySessions);

/**
 * @openapi
 * /api/sessions/{id}:
 *   get:
 *     tags:
 *       - Sessions
 *     summary: Get session details by ID or Invite Code
 *     description: Retrieves complete details of a session, its participants, game, and host. Supports UUID or 8-character invite code (e.g. SES-A1B2C).
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Session UUID or Invite Code
 *     responses:
 *       200:
 *         description: Session details
 *       404:
 *         description: Session not found
 */
router.get('/:id', optionalAuthenticate, getSessionById);

/**
 * @openapi
 * /api/sessions/{id}/join:
 *   post:
 *     tags:
 *       - Sessions
 *     summary: Join a gaming session
 *     description: Registers the authenticated user as a PLAYER participant in the session.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session UUID
 *     responses:
 *       200:
 *         description: Successfully joined the session
 *       400:
 *         description: Session is full or not open
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: Already a participant
 */
router.post('/:id/join', authenticate, joinSession);

/**
 * @openapi
 * /api/sessions/{id}/leave:
 *   post:
 *     tags:
 *       - Sessions
 *     summary: Leave a gaming session
 *     description: Removes the authenticated user from the session participant list.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session UUID
 *     responses:
 *       200:
 *         description: Successfully left the session
 *       400:
 *         description: Host cannot leave the session
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Not a participant
 */
router.post('/:id/leave', authenticate, leaveSession);

/**
 * @openapi
 * /api/sessions/{id}/participants/{userId}:
 *   delete:
 *     tags:
 *       - Sessions
 *     summary: Kick a participant from the session
 *     description: Allows the session host or an administrator to remove a player from the session. If the session was marked FULL, its status is reopened to OPEN.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session UUID
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: User UUID to kick/remove
 *     responses:
 *       200:
 *         description: Player successfully removed from session
 *       400:
 *         description: Invalid request or cannot remove the session host
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Only host or admin can remove players
 *       404:
 *         description: Session or participant not found
 */
router.delete('/:id/participants/:userId', authenticate, kickParticipant);

/**
 * @openapi
 * /api/sessions/{id}/transfer-host:
 *   post:
 *     tags:
 *       - Sessions
 *     summary: Transfer session host ownership to another participant
 *     description: Passes the HOST role to another active player in the session. The current host becomes a regular PLAYER. Broadcasts a real-time hostChanged event.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session UUID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - newHostUserId
 *             properties:
 *               newHostUserId:
 *                 type: string
 *                 format: uuid
 *                 description: UUID of the joined participant to promote to Host
 *     responses:
 *       200:
 *         description: Host ownership successfully transferred
 *       400:
 *         description: Target user is already the host or invalid request
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Only current host or admin can transfer ownership
 *       404:
 *         description: Session or target participant not found
 */
router.post(
  '/:id/transfer-host',
  authenticate,
  validate({ body: transferHostSchema }),
  transferHost
);

/**
 * @openapi
 * /api/sessions/{id}:
 *   delete:
 *     tags:
 *       - Sessions
 *     summary: Delete a gaming session
 *     description: Permanently deletes a gaming session and broadcasts a cancellation event. Only the host or an administrator can delete a session.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session UUID
 *     responses:
 *       200:
 *         description: Gaming session deleted
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Only host or admin
 *       404:
 *         description: Session not found
 */
router.delete('/:id', authenticate, deleteSession);

/**
 * @openapi
 * /api/sessions/{id}/status:
 *   patch:
 *     tags:
 *       - Sessions
 *     summary: Update session status
 *     description: Allows the host or admin to change the status (e.g. to IN_PROGRESS, CANCELLED).
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session UUID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [OPEN, FULL, IN_PROGRESS, COMPLETED, CANCELLED]
 *     responses:
 *       200:
 *         description: Status updated
 *       403:
 *         description: Forbidden (only host or admin)
 */
router.patch(
  '/:id/status',
  authenticate,
  validate({ body: updateSessionStatusSchema }),
  updateSessionStatus
);

/**
 * @openapi
 * /api/sessions/{id}/state:
 *   patch:
 *     tags:
 *       - Sessions
 *     summary: Update real-time interactive game state (for plugins)
 *     description: Updates the JSON gameState object representing board state, turn trackers, or custom plugin layout data.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session UUID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - gameState
 *             properties:
 *               gameState:
 *                 type: object
 *                 example: { "currentRound": 3, "turnPlayerId": "user-uuid", "scores": { "p1": 42, "p2": 38 } }
 *     responses:
 *       200:
 *         description: Game state updated
 *       403:
 *         description: Only session participants can update game state
 */
router.patch(
  '/:id/state',
  authenticate,
  validate({ body: updateGameStateSchema }),
  updateGameState
);

/**
 * @openapi
 * /api/sessions/{id}/finish:
 *   post:
 *     tags:
 *       - Sessions
 *     summary: Conclude session and record match scores
 *     description: Marks the session as COMPLETED and records final scores and winner flags for participants.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session UUID
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               results:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - userId
 *                   properties:
 *                     userId:
 *                       type: string
 *                       format: uuid
 *                     score:
 *                       type: integer
 *                       example: 104
 *                     isWinner:
 *                       type: boolean
 *                       example: true
 *     responses:
 *       200:
 *         description: Session finalized and results saved
 *       403:
 *         description: Forbidden (only host or admin)
 */
router.post(
  '/:id/finish',
  authenticate,
  validate({ body: finishSessionSchema }),
  finishSession
);

/**
 * @openapi
 * /api/sessions/{id}/messages:
 *   get:
 *     tags:
 *       - Sessions
 *     summary: Get session chat history
 *     description: Returns the chat messages sent by participants in this session channel.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session UUID
 *     responses:
 *       200:
 *         description: Chat messages history
 */
router.get('/:id/messages', authenticate, getSessionMessages);

/**
 * @openapi
 * /api/sessions/{id}/messages:
 *   post:
 *     tags:
 *       - Sessions
 *     summary: Send a message in session chat
 *     description: Posts a text message to the session discussion channel. Only joined participants can send messages.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session UUID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - content
 *             properties:
 *               content:
 *                 type: string
 *                 example: Looking forward to the game! I'll bring the Dune expansions.
 *     responses:
 *       201:
 *         description: Message sent
 *       403:
 *         description: Must be a participant to chat
 */
router.post(
  '/:id/messages',
  authenticate,
  validate({ body: createSessionMessageSchema }),
  postSessionMessage
);

/**
 * @openapi
 * /api/sessions/{id}/call:
 *   get:
 *     tags:
 *       - Sessions
 *     summary: Get WebRTC video call credentials and active call participants
 *     description: Returns STUN/TURN ICE server configuration, list of active callers, and Socket.io signaling event definitions for peer-to-peer video calls and screen sharing.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session UUID
 *     responses:
 *       200:
 *         description: WebRTC video call details and active participants
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 sessionId:
 *                   type: string
 *                 sessionTitle:
 *                   type: string
 *                 locationType:
 *                   type: string
 *                 iceServers:
 *                   type: array
 *                   items:
 *                     type: object
 *                 activeParticipants:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       socketId:
 *                         type: string
 *                       userId:
 *                         type: string
 *                       username:
 *                         type: string
 *                       avatarUrl:
 *                         type: string
 *                         nullable: true
 *                       isAudioMuted:
 *                         type: boolean
 *                       isVideoMuted:
 *                         type: boolean
 *                       isScreenSharing:
 *                         type: boolean
 *                       joinedCallAt:
 *                         type: string
 *                 activeCallCount:
 *                   type: integer
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Must be a participant to access the video call
 *       404:
 *         description: Session not found
 */
router.get('/:id/call', authenticate, getSessionCallInfo);

/**
 * @openapi
 * /api/sessions/{id}/turn:
 *   get:
 *     tags:
 *       - Sessions
 *     summary: Get current turn state and active player
 *     description: Returns who is currently on turn, current round, player order, and whether it is the authenticated user's turn.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session UUID
 *     responses:
 *       200:
 *         description: Current session turn status
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Session not found
 */
router.get('/:id/turn', authenticate, getSessionTurn);

/**
 * @openapi
 * /api/sessions/{id}/turn/next:
 *   post:
 *     tags:
 *       - Sessions
 *     summary: Pass turn to the next player
 *     description: Advances the turn to the next player in order. Can be invoked by the current active player (normal pass), or by the session host/admin (skip AFK player). Automatically increments round count when cycling back to the first player.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session UUID
 *     responses:
 *       200:
 *         description: Turn successfully advanced
 *       400:
 *         description: Invalid session state
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Not your turn to pass, and not host/admin
 *       404:
 *         description: Session not found
 */
router.post('/:id/turn/next', authenticate, nextSessionTurn);

/**
 * @openapi
 * /api/sessions/{id}/turn/set:
 *   post:
 *     tags:
 *       - Sessions
 *     summary: Configure or override session turn state
 *     description: Allows the session host or an administrator to set the active player, reorder the turn sequence, set round number, or set turn timeout.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session UUID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               targetUserId:
 *                 type: string
 *                 format: uuid
 *                 description: User ID to immediately set as active on turn
 *               turnOrderUserIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: uuid
 *                 description: Custom player turn sequence
 *               roundNumber:
 *                 type: integer
 *                 example: 2
 *               turnTimeoutSeconds:
 *                 type: integer
 *                 example: 90
 *     responses:
 *       200:
 *         description: Turn state successfully configured
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Only host or admin
 *       404:
 *         description: Session not found
 */
router.post('/:id/turn/set', authenticate, validate({ body: setTurnSchema }), setSessionTurn);

export default router;
