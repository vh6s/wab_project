import { Router } from 'express';
import {
  getUsers,
  getUserById,
  deleteMyAccount,
  getMyMatchHistory,
  getUserMatchHistory,
} from '../controllers/users.controller.js';
import { authenticate } from '../middlewares/auth.js';

const router = Router();

/**
 * @openapi
 * /api/users:
 *   get:
 *     tags:
 *       - Users
 *     summary: Get all users
 *     description: Returns a list of all registered users with optional search and role filtering. Sensitive fields such as passwords are excluded.
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search query matching username or email (case-insensitive)
 *       - in: query
 *         name: role
 *         schema:
 *           $ref: '#/components/schemas/UserRole'
 *         description: Filter users by role (USER, BUSINESS_OWNER, ADMIN, etc.)
 *     responses:
 *       200:
 *         description: Successfully retrieved list of users
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 total:
 *                   type: integer
 *                   example: 2
 *                 users:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/User'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/', getUsers);

/**
 * @openapi
 * /api/users/me:
 *   delete:
 *     tags:
 *       - Users
 *     summary: Delete own user account
 *     description: Permanently deletes the currently authenticated user's account and all their personal data. Optional password confirmation can be passed in request body.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               password:
 *                 type: string
 *                 format: password
 *                 example: SecurePass123
 *     responses:
 *       200:
 *         description: Account deleted successfully
 *       401:
 *         description: Unauthorized or incorrect password
 *       404:
 *         description: User account not found
 */
router.delete('/me', authenticate, deleteMyAccount);

/**
 * @openapi
 * /api/users/me/matches:
 *   get:
 *     tags:
 *       - Users
 *     summary: Get my completed match history and personal gaming stats
 *     description: Retrieves the authenticated user's gaming journal including all completed matches, win/loss record, total playtime, scores, favorite game, and fellow players.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Match history and lifetime personal gaming statistics
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User not found
 */
router.get('/me/matches', authenticate, getMyMatchHistory);

/**
 * @openapi
 * /api/users/{id}:
 *   get:
 *     tags:
 *       - Users
 *     summary: Get user profile by ID
 *     description: Retrieves the public profile of a user by their unique UUID.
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
 *         description: User profile found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       400:
 *         description: Bad request (missing user ID)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/:id', getUserById);

/**
 * @openapi
 * /api/users/{id}/matches:
 *   get:
 *     tags:
 *       - Users
 *     summary: Get public match history and gaming stats for a specific user
 *     description: Retrieves the public gaming history and match journal of any player by their user ID.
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
 *         description: Public match history and statistics
 *       400:
 *         description: Invalid user ID
 *       404:
 *         description: User not found
 */
router.get('/:id/matches', getUserMatchHistory);

export default router;
