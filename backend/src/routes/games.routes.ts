import { Router } from 'express';
import { getGames, getGameById, createGame } from '../controllers/games.controller.js';
import { getGlobalGamesAnalytics, getGameStatisticsById } from '../controllers/games-analytics.controller.js';
import { validate } from '../middlewares/validate.js';
import { authenticate } from '../middlewares/auth.js';
import { createGameSchema } from '../schemas/games.schema.js';

const router = Router();

/**
 * @openapi
 * /api/games:
 *   get:
 *     tags:
 *       - Games
 *     summary: List and search board games
 *     description: Retrieves a list of board games from the central catalog with filtering by title, description, player count, and category.
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search query matching game title or description (case-insensitive)
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Filter by category (e.g. Strategy, Party, Deckbuilder)
 *       - in: query
 *         name: minPlayers
 *         schema:
 *           type: integer
 *         description: Filter games suitable for at least this number of players
 *       - in: query
 *         name: maxPlayers
 *         schema:
 *           type: integer
 *         description: Filter games supporting up to this number of players
 *     responses:
 *       200:
 *         description: Successfully retrieved games list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 total:
 *                   type: integer
 *                   example: 1
 *                 games:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Game'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/', getGames);

/**
 * @openapi
 * /api/games/analytics/overview:
 *   get:
 *     tags:
 *       - Games
 *     summary: Get platform-wide board game analytics and play statistics
 *     description: Computes aggregate statistics across all gaming sessions, including top 10 most played games, most popular games by unique players, average playtime, actual vs estimated durations, and category breakdowns.
 *     responses:
 *       200:
 *         description: Platform-wide board game analytics
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 summary:
 *                   type: object
 *                   properties:
 *                     totalGamesCatalog:
 *                       type: integer
 *                     totalSessionsCount:
 *                       type: integer
 *                     completedMatchesCount:
 *                       type: integer
 *                     activeSessionsCount:
 *                       type: integer
 *                     uniquePlayersCount:
 *                       type: integer
 *                     platformTotalPlaytimeMinutes:
 *                       type: integer
 *                     platformTotalPlaytimeHours:
 *                       type: number
 *                 mostPlayedGames:
 *                   type: array
 *                   items:
 *                     type: object
 *                 mostPopularGamesByPlayers:
 *                   type: array
 *                   items:
 *                     type: object
 *                 trendingGames:
 *                   type: array
 *                   items:
 *                     type: object
 *                 categoryBreakdown:
 *                   type: array
 *                   items:
 *                     type: object
 */
router.get('/analytics/overview', getGlobalGamesAnalytics);

/**
 * @openapi
 * /api/games/{id}:
 *   get:
 *     tags:
 *       - Games
 *     summary: Get game details by ID
 *     description: Retrieves full details of a specific board game by its unique UUID.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Board game UUID
 *     responses:
 *       200:
 *         description: Board game details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 game:
 *                   $ref: '#/components/schemas/Game'
 *       400:
 *         description: Invalid game ID
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Game not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/:id', getGameById);

/**
 * @openapi
 * /api/games/{id}/statistics:
 *   get:
 *     tags:
 *       - Games
 *     summary: Get deep-dive play statistics and Hall of Fame for a specific game
 *     description: Retrieves historical metrics for a specific board game, including total sessions, completed matches, player count distribution, average actual duration vs box estimate, online/offline ratio, and top players (Hall of Fame).
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Board game UUID
 *     responses:
 *       200:
 *         description: Comprehensive statistics and analytics for the requested game
 *       400:
 *         description: Invalid game ID
 *       404:
 *         description: Game not found
 */
router.get('/:id/statistics', getGameStatisticsById);

/**
 * @openapi
 * /api/games:
 *   post:
 *     tags:
 *       - Games
 *     summary: Add a new board game to the catalog
 *     description: Creates a new board game entry in the database. Requires an authenticated session.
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
 *             properties:
 *               title:
 *                 type: string
 *                 example: Terraforming Mars
 *               description:
 *                 type: string
 *                 example: Giant corporations compete to transform the Red Planet into a habitable environment.
 *               minPlayers:
 *                 type: integer
 *                 default: 1
 *                 example: 1
 *               maxPlayers:
 *                 type: integer
 *                 default: 5
 *                 example: 5
 *               playTimeMinutes:
 *                 type: integer
 *                 example: 120
 *               minAge:
 *                 type: integer
 *                 example: 12
 *               category:
 *                 type: string
 *                 example: Strategy
 *               imageUrl:
 *                 type: string
 *                 format: uri
 *                 example: https://example.com/terraforming-mars.jpg
 *     responses:
 *       201:
 *         description: Board game created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Board game created successfully.
 *                 game:
 *                   $ref: '#/components/schemas/Game'
 *       400:
 *         description: Validation error in request body
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationErrorResponse'
 *       401:
 *         description: Unauthorized (missing or invalid Bearer token)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       409:
 *         description: Game with this title already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/', authenticate, validate({ body: createGameSchema }), createGame);

export default router;
