import { Router } from 'express';
import { getMe } from '../controllers/auth.controller.js';
import { deleteMyAccount } from '../controllers/users.controller.js';
import { authenticate } from '../middlewares/auth.js';

const router = Router();

/**
 * @openapi
 * /api/auth/me:
 *   get:
 *     tags:
 *       - Auth
 *     summary: Get profile of the current authenticated user
 *     description: >
 *       Verifies the Keycloak Bearer token, automatically provisions or links the local user
 *       account in PostgreSQL, and returns detailed profile information.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Authenticated user details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       401:
 *         description: Missing or invalid token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Account suspended by an administrator
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: User profile not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/me', authenticate, getMe);

/**
 * @openapi
 * /api/auth/me:
 *   delete:
 *     tags:
 *       - Auth
 *     summary: Delete own user account
 *     description: Permanently deletes the authenticated user's local account and all their personal data.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Account deleted successfully
 *       401:
 *         description: Unauthorized or invalid token
 *       404:
 *         description: User account not found
 */
router.delete('/me', authenticate, deleteMyAccount);

export default router;
