import { Router } from 'express';
import {
  getMyNotifications,
  markAllMyNotificationsAsRead,
  markMyNotificationAsRead,
} from '../controllers/notifications.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { notificationIdParamsSchema } from '../schemas/notifications.schema.js';

const router = Router();

router.use(authenticate);

/**
 * @openapi
 * /api/notifications:
 *   get:
 *     tags:
 *       - Notifications
 *     summary: List the signed-in user's recent notifications
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Recent notifications and unread count
 *       401:
 *         description: Authentication required
 */
router.get('/', getMyNotifications);
router.patch('/read-all', markAllMyNotificationsAsRead);

/**
 * @openapi
 * /api/notifications/{id}/read:
 *   patch:
 *     tags:
 *       - Notifications
 *     summary: Mark one of the signed-in user's notifications as read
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
 *         description: Notification marked as read
 *       404:
 *         description: Notification not found for this user
 *       401:
 *         description: Authentication required
 */
router.patch(
  '/:id/read',
  validate({ params: notificationIdParamsSchema }),
  markMyNotificationAsRead
);

export default router;
