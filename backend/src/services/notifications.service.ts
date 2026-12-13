import { prisma } from '../db.js';

const notificationSelect = {
  id: true,
  type: true,
  title: true,
  message: true,
  venueProfileId: true,
  groupId: true,
  sessionId: true,
  tournamentId: true,
  readAt: true,
  createdAt: true,
} as const;

export class NotificationServiceError extends Error {
  constructor(
    message: string,
    public readonly status: 404
  ) {
    super(message);
    this.name = 'NotificationServiceError';
  }
}

export async function listNotifications(userId: string) {
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      select: notificationSelect,
      orderBy: { createdAt: 'desc' },
      take: 20,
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
