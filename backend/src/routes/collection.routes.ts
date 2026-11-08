import { Router } from 'express';
import {
  getMyCollection,
  getGameCollectionStatus,
  updateGameCollectionStatus,
  removeFromCollection,
  getUserPublicCollection,
} from '../controllers/collection.controller.js';
import { validate } from '../middlewares/validate.js';
import { authenticate } from '../middlewares/auth.js';
import { updateCollectionItemSchema } from '../schemas/collection.schema.js';

const router = Router();

/**
 * @openapi
 * /api/collection:
 *   get:
 *     tags:
 *       - Collection
 *     summary: Get my personal board game collection, favorites, and wishlist
 *     description: Retrieves the authenticated user's personal game collection. Supports filtering by type (owned, favorites, wishlist).
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [all, owned, favorites, wishlist]
 *           default: all
 *         description: Filter collection by status
 *  *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *         description: Maximum number of items to return (all items if omitted)
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           minimum: 0
 *           default: 0
 *         description: Number of items to skip
 *     responses:
 *       200:
 *         description: User collection retrieved
 *  *    400:
 *         description: Invalid pagination parameters
 *       401:
 *         description: Unauthorized
 */
router.get('/', authenticate, getMyCollection);

/**
 * @openapi
 * /api/collection/games/{gameId}:
 *   get:
 *     tags:
 *       - Collection
 *     summary: Get collection status for a specific game
 *     description: Checks whether the authenticated user owns, favorited, or has the specified game on their wishlist.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: gameId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Board Game UUID
 *     responses:
 *       200:
 *         description: Game collection status
 *       401:
 *         description: Unauthorized
 */
router.get('/games/:gameId', authenticate, getGameCollectionStatus);

/**
 * @openapi
 * /api/collection/games/{gameId}:
 *   put:
 *     tags:
 *       - Collection
 *     summary: Update collection flags, rating, or personal notes for a game
 *     description: Adds or updates a game in the user's shelf (isOwned), favorites (isFavorite), or wishlist (inWishlist), with optional 1-10 rating and notes.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: gameId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Board Game UUID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               isOwned:
 *                 type: boolean
 *                 example: true
 *               isFavorite:
 *                 type: boolean
 *                 example: true
 *               inWishlist:
 *                 type: boolean
 *                 example: false
 *               rating:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 10
 *                 example: 9
 *               notes:
 *                 type: string
 *                 example: Sleeved cards, includes expansion.
 *     responses:
 *       200:
 *         description: Collection status updated
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Board game not found
 */
router.put(
  '/games/:gameId',
  authenticate,
  validate({ body: updateCollectionItemSchema }),
  updateGameCollectionStatus
);

/**
 * @openapi
 * /api/collection/games/{gameId}:
 *   delete:
 *     tags:
 *       - Collection
 *     summary: Remove game from personal collection
 *     description: Completely removes the game from the user's collection, favorites, and wishlist.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: gameId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Board Game UUID
 *     responses:
 *       200:
 *         description: Removed from collection
 *       401:
 *         description: Unauthorized
 */
router.delete('/games/:gameId', authenticate, removeFromCollection);

/**
 * @openapi
 * /api/collection/users/{id}:
 *   get:
 *     tags:
 *       - Collection
 *     summary: View another player's public board game shelf and favorites
 *     description: Retrieves the public collection and favorites of another user by their user ID.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: User UUID
 *     responses:
 *       200:
 *         description: Player's public collection
 *       404:
 *         description: User not found
 */
router.get('/users/:id', getUserPublicCollection);

export default router;

