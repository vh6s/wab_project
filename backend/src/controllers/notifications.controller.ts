import type { Request, Response } from 'express';
import * as notificationsService from '../services/notifications.service.js';
import { NotificationServiceError } from '../services/notifications.service.js';

export async function getMyNotifications(req: Request, res: Response): Promise<void> {
  const result = await notificationsService.listNotifications(req.user!.id);
  res.json(result);
}

export async function markAllMyNotificationsAsRead(req: Request, res: Response): Promise<void> {
  const result = await notificationsService.markAllNotificationsAsRead(req.user!.id);
  res.json(result);
}

export async function markMyNotificationAsRead(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  try {
    const notification = await notificationsService.markNotificationAsRead(
      req.user!.id,
      req.params.id
    );
    res.json({ notification });
  } catch (error: unknown) {
    if (error instanceof NotificationServiceError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    throw error;
  }
}
