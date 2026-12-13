import type { NotificationType } from '@prisma/client';
import { prisma } from '../db.js';
import { getIO } from '../realtime/socket.js';

export const notificationSelect = {
  id: true,
  type: true,
  title: true,
  message: true,
  venueProfileId: true,
  groupId: true,
  sessionId: true,
  tournamentId: true,
  bazaarListingId: true,
  readAt: true,
  createdAt: true,
} as const;

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  venueProfileId?: string | null;
  groupId?: string | null;
  sessionId?: string | null;
  tournamentId?: string | null;
  bazaarListingId?: string | null;
}

export class NotificationServiceError extends Error {
  constructor(
    message: string,
    public readonly status: 404
  ) {
    super(message);
    this.name = 'NotificationServiceError';
  }
}

export async function createNotification(input: CreateNotificationInput) {
  const notification = await prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      venueProfileId: input.venueProfileId ?? null,
      groupId: input.groupId ?? null,
      sessionId: input.sessionId ?? null,
      tournamentId: input.tournamentId ?? null,
      bazaarListingId: input.bazaarListingId ?? null,
    },
    select: notificationSelect,
  });

  getIO()?.to(`user:${input.userId}`).emit('notification:new', notification);
  return notification;
}

export async function createNotifications(inputs: CreateNotificationInput[]): Promise<void> {
  if (inputs.length === 0) return;

  const created = await Promise.all(inputs.map((input) => createNotification(input)));
  void created;
}

export async function listNotifications(userId: string) {
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      select: notificationSelect,
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { notifications, unreadCount };
}

export async function markNotificationAsRead(userId: string, notificationId: string) {
  await prisma.notification.updateMany({
    where: { id: notificationId, userId },
    data: { readAt: new Date() },
  });
  const notification = await prisma.notification.findFirst({
    where: { id: notificationId, userId },
    select: notificationSelect,
  });
  if (!notification) {
    throw new NotificationServiceError('Notification not found.', 404);
  }
  return notification;
}

export async function markAllNotificationsAsRead(userId: string): Promise<{ updatedCount: number }> {
  const result = await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  return { updatedCount: result.count };
}
