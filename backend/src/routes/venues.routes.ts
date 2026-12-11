import { Router } from 'express';
import {
  acceptVenueInvitation,
  cancelMyVenueReservation,
  cancelVenueReservation,
  borrowVenueGame,
  createVenueReservation,
  createVenueTable,
  deleteVenueEmployee,
  getMyVenueReservations,
  getMyVenueGameLoans,
  getMyVenueInvitations,
  getMyVenueMemberships,
  getMyVenueProfiles,
  getVenueAvailability,
  getVenueBookingSettings,
  getVenueEmployees,
  getVenueProfile,
  getVenueProfiles,
  getVenueReservations,
  getVenueGameLoans,
  getVenueStatistics,
  inviteVenueEmployee,
  publishVenueProfile,
  returnVenueGameLoan,
  setVenueTableActive,
  updateVenueBookingSettings,
  updateVenueProfile,
} from '../controllers/venues.controller.js';
import {
  deleteVenueTable,
  geocodeVenues,
  getVenueAvailabilityCalendar,
  getVenueDailySchedule,
  getVenueManageOverview,
  reverseGeocodeVenue,
} from '../controllers/venue-calendar.controller.js';
import { authenticate, optionalAuthenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  inviteVenueEmployeeSchema,
  createVenueGameLoanSchema,
  createVenueReservationSchema,
  createVenueTableSchema,
  updateVenueProfileSchema,
  updateVenueBookingSettingsSchema,
  updateVenueTableSchema,
  venueEmployeeParamsSchema,
  venueAvailabilityCalendarQuerySchema,
  venueAvailabilityQuerySchema,
  venueGeocodeQuerySchema,
  venueReverseGeocodeQuerySchema,
  venueInvitationParamsSchema,
  venueGameLoanParamsSchema,
  venueProfileIdParamsSchema,
  venueProfileListQuerySchema,
  venueReservationIdParamsSchema,
  venueReservationParamsSchema,
  venueReservationsListQuerySchema,
  venueScheduleQuerySchema,
  venueStatisticsQuerySchema,
  venueTableParamsSchema,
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
router.get('/geocode', validate({ query: venueGeocodeQuerySchema }), geocodeVenues);
router.get(
  '/reverse-geocode',
  validate({ query: venueReverseGeocodeQuerySchema }),
  reverseGeocodeVenue
);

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
 * /api/venues/reservations/mine:
 *   get:
 *     tags:
 *       - Venues
 *     summary: List the signed-in user's reservations
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Paginated reservation history
 */
router.get('/reservations/mine', authenticate, getMyVenueReservations);

/**
 * @openapi
 * /api/venues/game-loans/mine:
 *   get:
 *     tags:
 *       - Venues
 *     summary: List the signed-in user's game loans
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Paginated game loan history
 */
router.get('/game-loans/mine', authenticate, getMyVenueGameLoans);

/**
 * @openapi
 * /api/venues/reservations/{reservationId}:
 *   delete:
 *     tags:
 *       - Venues
 *     summary: Cancel one of the signed-in user's reservations
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: reservationId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       204:
 *         description: Reservation cancelled
 *       403:
 *         description: Reservation belongs to another user
 */
router.delete(
  '/reservations/:reservationId',
  authenticate,
  validate({ params: venueReservationIdParamsSchema }),
  cancelMyVenueReservation
);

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
 * /api/venues/{id}/booking-settings:
 *   get:
 *     tags:
 *       - Venues
 *     summary: Get the signed-in owner's table and opening-hour settings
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
 *         description: Venue time zone, weekly opening hours, and tables
 *       403:
 *         description: Signed-in user is not the assigned owner
 *   put:
 *     tags:
 *       - Venues
 *     summary: Set the venue time zone and weekly opening hours
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [timeZone, openingHours]
 *             properties:
 *               timeZone:
 *                 type: string
 *               openingHours:
 *                 type: array
 *                 minItems: 7
 *                 maxItems: 7
 *                 items:
 *                   type: object
 *                   required: [weekday, isClosed, openTime, closeTime]
 *                   properties:
 *                     weekday:
 *                       type: integer
 *                       minimum: 0
 *                       maximum: 6
 *                     isClosed:
 *                       type: boolean
 *                     openTime:
 *                       type: string
 *                       nullable: true
 *                     closeTime:
 *                       type: string
 *                       nullable: true
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Booking settings updated
 *       403:
 *         description: Signed-in user is not the assigned owner
 */
router.get(
  '/:id/booking-settings',
  authenticate,
  validate({ params: venueProfileIdParamsSchema }),
  getVenueBookingSettings
);
router.put(
  '/:id/booking-settings',
  authenticate,
  validate({ params: venueProfileIdParamsSchema, body: updateVenueBookingSettingsSchema }),
  updateVenueBookingSettings
);

/**
 * @openapi
 * /api/venues/{id}/tables:
 *   post:
 *     tags:
 *       - Venues
 *     summary: Add a reservable table to the venue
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
 *             required: [name, capacity]
 *             properties:
 *               name:
 *                 type: string
 *               capacity:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Reservable table created
 *       403:
 *         description: Signed-in user is not the assigned owner
 */
router.post(
  '/:id/tables',
  authenticate,
  validate({ params: venueProfileIdParamsSchema, body: createVenueTableSchema }),
  createVenueTable
);

/**
 * @openapi
 * /api/venues/{id}/tables/{tableId}:
 *   patch:
 *     tags:
 *       - Venues
 *     summary: Change whether a table is available for new reservations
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
 *         name: tableId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Table availability updated
 *       403:
 *         description: Signed-in user is not the assigned owner
 *       409:
 *         description: Future reservations must be cancelled first
 */
router.patch(
  '/:id/tables/:tableId',
  authenticate,
  validate({ params: venueTableParamsSchema, body: updateVenueTableSchema }),
  setVenueTableActive
);
router.delete(
  '/:id/tables/:tableId',
  authenticate,
  validate({ params: venueTableParamsSchema }),
  deleteVenueTable
);

router.get(
  '/:id/availability/calendar',
  validate({ params: venueProfileIdParamsSchema, query: venueAvailabilityCalendarQuerySchema }),
  getVenueAvailabilityCalendar
);
router.get(
  '/:id/manage',
  authenticate,
  validate({ params: venueProfileIdParamsSchema }),
  getVenueManageOverview
);
router.get(
  '/:id/schedule',
  authenticate,
  validate({ params: venueProfileIdParamsSchema, query: venueScheduleQuerySchema }),
  getVenueDailySchedule
);

/**
 * @openapi
 * /api/venues/{id}/availability:
 *   get:
 *     tags:
 *       - Venues
 *     summary: Find available tables for a date, duration, and party size
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: date
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: durationMinutes
 *         required: true
 *         schema:
 *           type: integer
 *           minimum: 60
 *           maximum: 240
 *       - in: query
 *         name: partySize
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Matching tables for each start time, including per-table availability
 *       400:
 *         description: Invalid date or date outside the booking window
 */
router.get(
  '/:id/availability',
  validate({ params: venueProfileIdParamsSchema, query: venueAvailabilityQuerySchema }),
  getVenueAvailability
);

/**
 * @openapi
 * /api/venues/{id}/game-loans:
 *   post:
 *     tags:
 *       - Venues
 *     summary: Immediately borrow an available game copy for seven days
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
 *             required: [gameId]
 *             properties:
 *               gameId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       201:
 *         description: Game borrowed
 *       409:
 *         description: No copies are available
 */
router.post(
  '/:id/game-loans',
  authenticate,
  validate({ params: venueProfileIdParamsSchema, body: createVenueGameLoanSchema }),
  borrowVenueGame
);

/**
 * @openapi
 * /api/venues/{id}/game-loans:
 *   get:
 *     tags:
 *       - Venues
 *     summary: List active game loans for a venue owner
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
 *         description: Paginated outstanding game loans
 *       403:
 *         description: Signed-in user is not the assigned owner
 */
router.get(
  '/:id/game-loans',
  authenticate,
  validate({ params: venueProfileIdParamsSchema }),
  getVenueGameLoans
);

/**
 * @openapi
 * /api/venues/{id}/game-loans/{loanId}/return:
 *   patch:
 *     tags:
 *       - Venues
 *     summary: Mark a borrowed game as returned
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
 *         name: loanId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Game marked as returned
 *       403:
 *         description: Signed-in user is not the assigned owner
 */
router.patch(
  '/:id/game-loans/:loanId/return',
  authenticate,
  validate({ params: venueGameLoanParamsSchema }),
  returnVenueGameLoan
);

/**
 * @openapi
 * /api/venues/{id}/statistics:
 *   get:
 *     tags:
 *       - Venues
 *     summary: View game-loan and reservation statistics for an owned venue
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
 *         description: Game demand and reservation patterns for the last 90 days
 *       403:
 *         description: Signed-in user is not the assigned owner
 */
router.get(
  '/:id/statistics',
  authenticate,
  validate({ params: venueProfileIdParamsSchema, query: venueStatisticsQuerySchema }),
  getVenueStatistics
);

/**
 * @openapi
 * /api/venues/{id}/reservations:
 *   post:
 *     tags:
 *       - Venues
 *     summary: Immediately confirm a table reservation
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
 *             required: [tableId, startAt, durationMinutes, partySize]
 *             properties:
 *               tableId:
 *                 type: string
 *                 format: uuid
 *               startAt:
 *                 type: string
 *                 format: date-time
 *               durationMinutes:
 *                 type: integer
 *               partySize:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Reservation immediately confirmed
 *       409:
 *         description: Table is no longer available for the selected time
 *   get:
 *     tags:
 *       - Venues
 *     summary: List upcoming reservations for the venue owner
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
 *         description: Paginated upcoming reservations
 *       403:
 *         description: Signed-in user is not the assigned owner
 */
router.post(
  '/:id/reservations',
  authenticate,
  validate({ params: venueProfileIdParamsSchema, body: createVenueReservationSchema }),
  createVenueReservation
);
router.get(
  '/:id/reservations',
  authenticate,
  validate({ params: venueProfileIdParamsSchema, query: venueReservationsListQuerySchema }),
  getVenueReservations
);

/**
 * @openapi
 * /api/venues/{id}/reservations/{reservationId}:
 *   delete:
 *     tags:
 *       - Venues
 *     summary: Cancel a reservation as the venue owner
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
 *         name: reservationId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       204:
 *         description: Reservation cancelled
 *       403:
 *         description: Signed-in user is not the assigned owner
 */
router.delete(
  '/:id/reservations/:reservationId',
  authenticate,
  validate({ params: venueReservationParamsSchema }),
  cancelVenueReservation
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
router.get('/:id', optionalAuthenticate, validate({ params: venueProfileIdParamsSchema }), getVenueProfile);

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
