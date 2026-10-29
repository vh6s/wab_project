import { Router } from 'express';

const router = Router();

/**
 * @openapi
 * /api/games:
 *   get:
 *     tags:
 *       - Games
 *     summary: List board games
 *     description: Retrieves a list of board games with optional search and player count filtering.
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search query matching game title or designer
 *       - in: query
 *         name: minPlayers
 *         schema:
 *           type: integer
 *         description: Minimum required players
 *     responses:
 *       200:
 *         description: Successfully retrieved list of games
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 games:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id: { type: string, example: "game-1" }
 *                       title: { type: string, example: "Terraforming Mars" }
 *                       minPlayers: { type: integer, example: 1 }
 *                       maxPlayers: { type: integer, example: 5 }
 *                       playTimeMinutes: { type: integer, example: 120 }
 */
router.get('/', (_req, res) => {
  // Placeholder endpoint for the central board games catalog
  res.json({
    games: [],
    message: 'Games catalog endpoint ready for database connection.',
  });
});

export default router;
