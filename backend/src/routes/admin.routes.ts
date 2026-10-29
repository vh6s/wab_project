import { Router } from 'express';
import { adminGetPlugins, adminReviewPlugin } from '../controllers/plugins.controller.js';
import { validate } from '../middlewares/validate.js';
import { authenticate, requireRole } from '../middlewares/auth.js';
import { reviewPluginSchema } from '../schemas/plugins.schema.js';

const router = Router();

// Protect all admin routes with authentication and ADMIN role requirement
router.use(authenticate, requireRole('ADMIN'));

/**
 * @openapi
 * /api/admin/plugins:
 *   get:
 *     tags:
 *       - Admin
 *     summary: Admin review queue for community plugins
 *     description: Retrieves all community plugins with optional filtering by status (PENDING, APPROVED, REJECTED). Requires ADMIN role.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, APPROVED, REJECTED]
 *         description: Filter plugins by approval status (use PENDING for queue)
 *       - in: query
 *         name: gameId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by game ID
 *     responses:
 *       200:
 *         description: List of plugins in review queue
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (Admin role required)
 */
router.get('/plugins', adminGetPlugins);

/**
 * @openapi
 * /api/admin/plugins/{id}/review:
 *   patch:
 *     tags:
 *       - Admin
 *     summary: Approve or reject a community plugin
 *     description: Sets the status of a plugin to APPROVED or REJECTED. When rejecting, a rejectionReason must be provided. Requires ADMIN role.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Plugin UUID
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
 *                 enum: [APPROVED, REJECTED]
 *                 example: APPROVED
 *               rejectionReason:
 *                 type: string
 *                 example: Layout schema does not validate against standard widgets.
 *     responses:
 *       200:
 *         description: Plugin review recorded successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (Admin role required)
 *       404:
 *         description: Plugin not found
 */
router.patch('/plugins/:id/review', validate({ body: reviewPluginSchema }), adminReviewPlugin);

export default router;

