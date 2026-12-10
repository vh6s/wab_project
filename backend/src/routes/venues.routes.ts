import { Router } from 'express';
import {
  acceptVenueInvitation,
  deleteVenueEmployee,
  getMyVenueInvitations,
  getMyVenueMemberships,
  getMyVenueProfiles,
  getVenueEmployees,
  getVenueProfile,
  getVenueProfiles,
  inviteVenueEmployee,
  publishVenueProfile,
  updateVenueProfile,
} from '../controllers/venues.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  inviteVenueEmployeeSchema,
  updateVenueProfileSchema,
  venueEmployeeParamsSchema,
  venueInvitationParamsSchema,
  venueProfileIdParamsSchema,
  venueProfileListQuerySchema,
} from '../schemas/venues.schema.js';

const router = Router();

/**
 * @openapi
 * /api/venues:
 *   get:
 *     tags:
 *       - Venues
 *     summary: List published venue profiles
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: city
 *         schema:
 *           type: string
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Paginated published venue profiles
 */
router.get('/', validate({ query: venueProfileListQuerySchema }), getVenueProfiles);

/**
 * @openapi
 * /api/venues/mine:
 *   get:
 *     tags:
 *       - Venues
 *     summary: List venue profiles assigned to the signed-in owner
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Owned venue profiles, including setup-required profiles
 *       401:
 *         description: Authentication required
 */
router.get('/mine', authenticate, getMyVenueProfiles);

/**
 * @openapi
 * /api/venues/invitations/mine:
 *   get:
 *     tags:
 *       - Venues
 *     summary: List invitations addressed to the signed-in user
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Pending venue team invitations
 */
router.get('/invitations/mine', authenticate, getMyVenueInvitations);

/**
 * @openapi
 * /api/venues/invitations/{venueProfileId}/accept:
 *   post:
 *     tags:
 *       - Venues
 *     summary: Accept a venue team invitation
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: venueProfileId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Invitation accepted
 *       404:
 *         description: No invitation exists for the signed-in user
 */
router.post(
  '/invitations/:venueProfileId/accept',
  authenticate,
  validate({ params: venueInvitationParamsSchema }),
  acceptVenueInvitation
);

/**
 * @openapi
 * /api/venues/employees/mine:
 *   get:
 *     tags:
 *       - Venues
 *     summary: List the signed-in user's active venue memberships
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Active venue memberships
 */
router.get('/employees/mine', authenticate, getMyVenueMemberships);

/**
 * @openapi
 * /api/venues/{id}/employees:
 *   get:
 *     tags:
 *       - Venues
 *     summary: List a venue's team members and pending invitations
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Venue employees and invitations
 *       403:
 *         description: Signed-in user is not the assigned owner
 */
router.get(
  '/:id/employees',
  authenticate,
  validate({ params: venueProfileIdParamsSchema }),
  getVenueEmployees
);

/**
 * @openapi
 * /api/venues/{id}/employees/invitations:
 *   post:
 *     tags:
 *       - Venues
 *     summary: Invite an existing user to a venue team
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       201:
 *         description: Invitation created
 *       403:
 *         description: Signed-in user is not the assigned owner
 *       404:
 *         description: Account not found
 */
router.post(
  '/:id/employees/invitations',
  authenticate,
  validate({ params: venueProfileIdParamsSchema, body: inviteVenueEmployeeSchema }),
  inviteVenueEmployee
);

/**
 * @openapi
 * /api/venues/{id}/employees/{userId}:
 *   delete:
 *     tags:
 *       - Venues
 *     summary: Remove a venue employee or cancel their pending invitation
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       204:
 *         description: Employee removed or invitation cancelled
 *       403:
 *         description: Signed-in user is not the assigned owner
 */
router.delete(
  '/:id/employees/:userId',
  authenticate,
  validate({ params: venueEmployeeParamsSchema }),
  deleteVenueEmployee
);

/**
 * @openapi
 * /api/venues/{id}:
 *   get:
 *     tags:
 *       - Venues
 *     summary: Get a published venue profile
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Published venue profile and available games
 *       404:
 *         description: Venue profile not found or not published
 */
router.get('/:id', validate({ params: venueProfileIdParamsSchema }), getVenueProfile);

/**
 * @openapi
 * /api/venues/{id}:
 *   patch:
 *     tags:
 *       - Venues
 *     summary: Update a venue profile owned by the signed-in user
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               address:
 *                 type: string
 *               city:
 *                 type: string
 *               games:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [gameId, availableToPlay, availableToRent]
 *                   properties:
 *                     gameId:
 *                       type: string
 *                       format: uuid
 *                     availableToPlay:
 *                       type: boolean
 *                     availableToRent:
 *                       type: boolean
 *     responses:
 *       200:
 *         description: Venue profile updated
 *       403:
 *         description: Signed-in user is not the assigned owner
 */
router.patch(
  '/:id',
  authenticate,
  validate({ params: venueProfileIdParamsSchema, body: updateVenueProfileSchema }),
  updateVenueProfile
);

/**
 * @openapi
 * /api/venues/{id}/publish:
 *   post:
 *     tags:
 *       - Venues
 *     summary: Publish a complete venue profile
 *     description: Requires an address, city, and at least one game available to play or rent.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Venue profile is publicly visible
 *       403:
 *         description: Signed-in user is not the assigned owner
 *       409:
 *         description: Venue profile is incomplete
 */
router.post(
  '/:id/publish',
  authenticate,
  validate({ params: venueProfileIdParamsSchema }),
  publishVenueProfile
);

export default router;
