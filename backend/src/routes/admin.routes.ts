import { Router } from 'express';
import { adminGetPlugins, adminReviewPlugin, adminUpdatePlugin } from '../controllers/plugins.controller.js';
import {
  adminGetUsers,
  adminGetUserById,
  adminBanUser,
  adminUpdateUserRole,
  adminDeleteUser,
} from '../controllers/admin.controller.js';
import { validate } from '../middlewares/validate.js';
import { authenticate, requireRole } from '../middlewares/auth.js';
import { reviewPluginSchema, adminUpdatePluginSchema } from '../schemas/plugins.schema.js';
import { adminBanUserSchema, adminUpdateUserRoleSchema } from '../schemas/admin.schema.js';
import { createVenueProfile } from '../controllers/venues.controller.js';
import {
  adminGetVenueProfiles,
  adminUpdateVenueProfile,
} from '../controllers/venue-calendar.controller.js';
import {
  adminUpdateVenueProfileSchema,
  createVenueProfileSchema,
  venueProfileIdParamsSchema,
} from '../schemas/venues.schema.js';

const router = Router();

// Protect all admin routes with authentication and ADMIN role requirement
router.use(authenticate, requireRole('ADMIN'));

/* ==========================================================================
   USER MANAGEMENT & MODERATION
   ========================================================================== */

/**
 * @openapi
 * /api/admin/users:
 *   get:
 *     tags:
 *       - Admin
 *     summary: List all users with moderation details
 *     description: Returns a comprehensive list of all registered users, including suspension status, role, and activity counters. Requires ADMIN role.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search query matching username or email
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *         description: Filter by role name (USER, BUSINESS_OWNER, ADMIN, etc.)
 *       - in: query
 *         name: isBanned
 *         schema:
 *           type: boolean
 *         description: Filter by suspension status (true = banned, false = active)
 *     responses:
 *       200:
 *         description: List of users with moderation details
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (Admin role required)
 */
router.get('/users', adminGetUsers);

/**
 * @openapi
 * /api/admin/users/{id}:
 *   get:
 *     tags:
 *       - Admin
 *     summary: Get complete user profile and activity
 *     description: Retrieves detailed user profile, recent activity, ban reason, and activity statistics. Requires ADMIN role.
 *     security:
 *       - bearerAuth: []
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
 *         description: Detailed user profile
 *       404:
 *         description: User not found
 */
router.get('/users/:id', adminGetUserById);

/**
 * @openapi
 * /api/admin/users/{id}/ban:
 *   patch:
 *     tags:
 *       - Admin
 *     summary: Ban or unban a user
 *     description: Suspends or reinstates a user account. Banned users are immediately locked out from logging in and accessing authenticated API endpoints. Requires ADMIN role.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: User UUID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - isBanned
 *             properties:
 *               isBanned:
 *                 type: boolean
 *                 example: true
 *               banReason:
 *                 type: string
 *                 example: Repeatedly harassing players in game sessions chat.
 *     responses:
 *       200:
 *         description: User suspension status updated
 *       400:
 *         description: Bad request (cannot ban your own account)
 *       404:
 *         description: User not found
 */
router.patch('/users/:id/ban', validate({ body: adminBanUserSchema }), adminBanUser);

/**
 * @openapi
 * /api/admin/users/{id}/role:
 *   patch:
 *     tags:
 *       - Admin
 *     summary: Change user role
 *     description: Promotes or demotes a user by assigning a different role (USER, BUSINESS_OWNER, BUSINESS_EMPLOYEE, ADMIN). Requires ADMIN role.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: User UUID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - roleName
 *             properties:
 *               roleName:
 *                 type: string
 *                 enum: [USER, BUSINESS_OWNER, BUSINESS_EMPLOYEE, ADMIN]
 *                 example: BUSINESS_OWNER
 *     responses:
 *       200:
 *         description: Role updated successfully
 *       400:
 *         description: Bad request
 *       404:
 *         description: User or role not found
 */
router.patch('/users/:id/role', validate({ body: adminUpdateUserRoleSchema }), adminUpdateUserRole);

/**
 * @openapi
 * /api/admin/users/{id}:
 *   delete:
 *     tags:
 *       - Admin
 *     summary: Permanently delete user account
 *     description: Permanently removes a user account from the database. Requires ADMIN role.
 *     security:
 *       - bearerAuth: []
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
 *         description: User deleted successfully
 *       400:
 *         description: Cannot delete your own account
 *       404:
 *         description: User not found
 */
router.delete('/users/:id', adminDeleteUser);

/**
 * @openapi
 * /api/admin/venues:
 *   post:
 *     tags:
 *       - Venues
 *     summary: Create an unpublished venue profile and assign its owner
 *     description: Creates a venue in setup-required status. Only administrators can assign an owner.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, ownerId]
 *             properties:
 *               name:
 *                 type: string
 *               ownerId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       201:
 *         description: Venue profile created for owner setup
 *       403:
 *         description: Administrator role required
 */
router.get('/venues', adminGetVenueProfiles);
router.post('/venues', validate({ body: createVenueProfileSchema }), createVenueProfile);
router.patch(
  '/venues/:id',
  validate({ params: venueProfileIdParamsSchema, body: adminUpdateVenueProfileSchema }),
  adminUpdateVenueProfile
);

/* ==========================================================================
   PLUGIN APPROVAL QUEUE
   ========================================================================== */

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
 *                 example: Plugin contains syntax error or broken turn logic.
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

/**
 * @openapi
 * /api/admin/plugins/{id}:
 *   patch:
 *     tags:
 *       - Admin
 *     summary: Update community plugin code or metadata
 *     description: Allows administrators to modify the UI schema, HTML code, name, description, or version of a plugin. Requires ADMIN role.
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
 *     responses:
 *       200:
 *         description: Plugin updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (Admin role required)
 *       404:
 *         description: Plugin not found
 */
router.patch('/plugins/:id', validate({ body: adminUpdatePluginSchema }), adminUpdatePlugin);

export default router;
