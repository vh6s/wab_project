import { describe, expect, it } from 'vitest';
import request from '../request.js';
import { createTestUser } from '../helpers.js';

describe('Notifications API', () => {
  it('notifies the assigned venue owner when an administrator creates a venue', async () => {
    const admin = await createTestUser({ role: 'ADMIN' });
    const owner = await createTestUser();
    const created = await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Meeple Corner', ownerId: owner.id });

    const notifications = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${owner.token}`);
    const otherUsersNotifications = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${admin.token}`);

    expect(created.status).toBe(201);
    expect(notifications.status).toBe(200);
    expect(notifications.body.unreadCount).toBe(1);
    expect(notifications.body.notifications).toEqual([
      expect.objectContaining({
        type: 'VENUE_OWNER_INVITED',
        title: 'Nová herna k nastavení',
        venueProfileId: created.body.venueProfile.id,
        readAt: null,
      }),
    ]);
    expect(otherUsersNotifications.body.notifications).toEqual([]);
  });

  it('lets only the recipient mark a notification as read', async () => {
    const admin = await createTestUser({ role: 'ADMIN' });
    const owner = await createTestUser();
    const otherUser = await createTestUser();
    await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Meeple Corner', ownerId: owner.id });
    const notifications = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${owner.token}`);
    const notificationId = notifications.body.notifications[0].id as string;

    const forbidden = await request
      .patch(`/api/notifications/${notificationId}/read`)
      .set('Authorization', `Bearer ${otherUser.token}`);
    const markedRead = await request
      .patch(`/api/notifications/${notificationId}/read`)
      .set('Authorization', `Bearer ${owner.token}`);
    const refreshed = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${owner.token}`);

    expect(forbidden.status).toBe(404);
    expect(markedRead.status).toBe(200);
    expect(markedRead.body.notification.readAt).toEqual(expect.any(String));
    expect(refreshed.body.unreadCount).toBe(0);
  });

  it('requires authentication to access notifications', async () => {
    const response = await request.get('/api/notifications');

    expect(response.status).toBe(401);
  });
});
