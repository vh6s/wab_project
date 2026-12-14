import { Router } from 'express';
import {
  getChatSummary,
  getConversations,
  getMessages,
  getUnreadNotifications,
  sendMessage,
} from '../controllers/bazaar-messages.controller.js';
import { validate } from '../middlewares/validate.js';
import { authenticate } from '../middlewares/auth.js';
import { sendBazaarMessageSchema } from '../schemas/bazaar.schema.js';

const router = Router();

/**
 * @openapi
 * /api/bazaar/messages/unread:
 *   get:
 *     tags:
 *       - Bazaar
 *     summary: Get my unread bazaar conversations as a seller and as a buyer
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Total of unread messages and the list of unread conversations
 *       401:
 *         description: Unauthorized
 */
router.get('/messages/unread', authenticate, getUnreadNotifications);

/**
 * @openapi
 * /api/bazaar/{id}/chat-summary:
 *   get:
 *     tags:
 *       - Bazaar
 *     summary: Get unread counts and thread state for a listing
 *     description: Does not mark any message as read.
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
 *         description: Role of the user, unread count and thread state
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Listing not found
 */
router.get('/:id/chat-summary', authenticate, getChatSummary);

/**
 * @openapi
 * /api/bazaar/{id}/conversations:
 *   get:
 *     tags:
 *       - Bazaar
 *     summary: List buyers who wrote to the seller of a listing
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
 *         description: Conversations with the last message and unread count
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Only the seller can list conversations
 *       404:
 *         description: Listing not found
 */
router.get('/:id/conversations', authenticate, getConversations);

/**
 * @openapi
 * /api/bazaar/{id}/messages:
 *   get:
 *     tags:
 *       - Bazaar
 *     summary: Get messages of a conversation and mark the other party's messages as read
 *     description: Buyers see their own conversation. The seller has to pass the buyerId query parameter.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: buyerId
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Messages in chronological order
 *       400:
 *         description: Seller did not select a buyer
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Listing not found
 */
router.get('/:id/messages', authenticate, getMessages);

/**
 * @openapi
 * /api/bazaar/{id}/messages:
 *   post:
 *     tags:
 *       - Bazaar
 *     summary: Send a message to the seller or answer a buyer
 *     description: New conversations cannot be started on sold listings.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       201:
 *         description: Message sent
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Listing or conversation not found
 *       409:
 *         description: Listing already sold and no conversation exists
 */
router.post('/:id/messages', authenticate, validate({ body: sendBazaarMessageSchema }), sendMessage);

export default router;