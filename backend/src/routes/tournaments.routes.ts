import { Router } from 'express';
import {
  advancePlayoff,
  createSessionForMatch,
  createTournament,
  deleteTournament,
  getMyTournaments,
  getTournamentDetail,
  listTournaments,
  recordMatchResult,
  registerForTournament,
  removeParticipant,
  startTournament,
  unregisterFromTournament,
  updateTournament,
} from '../controllers/tournaments.controller.js';
import { authenticate, optionalAuthenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  createTournamentSchema,
  recordMatchResultSchema,
  tournamentIdParamsSchema,
  tournamentMatchParamsSchema,
  tournamentParticipantParamsSchema,
  updateTournamentSchema,
} from '../schemas/tournaments.schema.js';

const router = Router();

/**
 * @openapi
 * /api/tournaments:
 *   get:
 *     tags: [Tournaments]
 *     summary: List public tournaments and leagues with pagination
 */
router.get('/', optionalAuthenticate, listTournaments);

/**
 * @openapi
 * /api/tournaments/my:
 *   get:
 *     tags: [Tournaments]
 *     summary: List tournaments organized by or joined by the current user
 *     security: [{ bearerAuth: [] }]
 */
router.get('/my', authenticate, getMyTournaments);

/**
 * @openapi
 * /api/tournaments/{id}:
 *   get:
 *     tags: [Tournaments]
 *     summary: Retrieve tournament details, participants, bracket/matches, and standings
 */
router.get('/:id', optionalAuthenticate, validate({ params: tournamentIdParamsSchema }), getTournamentDetail);

/**
 * @openapi
 * /api/tournaments:
 *   post:
 *     tags: [Tournaments]
 *     summary: Create a new tournament or league
 *     security: [{ bearerAuth: [] }]
 */
router.post('/', authenticate, validate({ body: createTournamentSchema }), createTournament);

router.patch(
  '/:id',
  authenticate,
  validate({ params: tournamentIdParamsSchema, body: updateTournamentSchema }),
  updateTournament
);

router.delete('/:id', authenticate, validate({ params: tournamentIdParamsSchema }), deleteTournament);

router.post('/:id/register', authenticate, validate({ params: tournamentIdParamsSchema }), registerForTournament);
router.delete(
  '/:id/register',
  authenticate,
  validate({ params: tournamentIdParamsSchema }),
  unregisterFromTournament
);
router.delete(
  '/:id/participants/:userId',
  authenticate,
  validate({ params: tournamentParticipantParamsSchema }),
  removeParticipant
);

router.post('/:id/start', authenticate, validate({ params: tournamentIdParamsSchema }), startTournament);
router.post(
  '/:id/advance-playoff',
  authenticate,
  validate({ params: tournamentIdParamsSchema }),
  advancePlayoff
);

router.patch(
  '/:id/matches/:matchId/result',
  authenticate,
  validate({ params: tournamentMatchParamsSchema, body: recordMatchResultSchema }),
  recordMatchResult
);

router.post(
  '/:id/matches/:matchId/session',
  authenticate,
  validate({ params: tournamentMatchParamsSchema }),
  createSessionForMatch
);

export default router;
