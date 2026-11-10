import { Router } from 'express';
import {
  listListings,
  getMyListings,
  getWishlistAlerts,
  getListing,
  createListing,
  updateListing,
  deleteListing,
} from '../controllers/bazaar.controller.js';
import { validate } from '../middlewares/validate.js';
import { authenticate } from '../middlewares/auth.js';
import { createListingSchema, updateListingSchema } from '../schemas/bazaar.schema.js';

const router = Router();

/**
 * @openapi
 * /api/bazaar:
 *   get:
 *     tags:
 *       - Bazaar
 *     summary: Browse active bazaar listings
 *     description: Supports filters search, city, condition, gameId, minPrice, maxPrice and pagination with limit and offset.
 *     responses:
 *       200:
 *         description: Paginated list of active listings
 *       400:
 *         description: Invalid filter parameters
 */
router.get('/', listListings);

/**
 * @openapi
 * /api/bazaar/my:
 *   get:
 *     tags:
 *       - Bazaar
 *     summary: Get my own listings in all statuses
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: My listings
 *       401:
 *         description: Unauthorized
 */
router.get('/my', authenticate, getMyListings);

router.get('/my', authenticate, getMyListings);

/**
 * @openapi
 * /api/bazaar/alerts:
 *   get:
 *     tags:
 *       - Bazaar
 *     summary: Get active listings of games on my wishlist
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Matching listings from other sellers
 *       401:
 *         description: Unauthorized
 */
router.get('/alerts', authenticate, getWishlistAlerts);

/**
 * @openapi
 * /api/bazaar/{id}:
 *   get:
 *     tags:
 *       - Bazaar
 *     summary: Get listing detail
 ...

/**
 * @openapi
 * /api/bazaar/{id}:
 *   get:
 *     tags:
 *       - Bazaar
 *     summary: Get listing detail
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Listing detail
 *       404:
 *         description: Listing not found
 */
router.get('/:id', getListing);

/**
 * @openapi
 * /api/bazaar:
 *   post:
 *     tags:
 *       - Bazaar
 *     summary: Create a new listing
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Listing created
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Board game not found
 */
router.post('/', authenticate, validate({ body: createListingSchema }), createListing);

/**
 * @openapi
 * /api/bazaar/{id}:
 *   patch:
 *     tags:
 *       - Bazaar
 *     summary: Update own listing or mark it as sold
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Listing updated
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Not the owner
 *       404:
 *         description: Listing not found
 */
router.patch('/:id', authenticate, validate({ body: updateListingSchema }), updateListing);

/**
 * @openapi
 * /api/bazaar/{id}:
 *   delete:
 *     tags:
 *       - Bazaar
 *     summary: Delete a listing as its owner or admin
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Listing deleted
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Not the owner
 *       404:
 *         description: Listing not found
 */
router.delete('/:id', authenticate, deleteListing);

export default router;