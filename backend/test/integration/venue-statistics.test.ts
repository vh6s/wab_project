import { describe, expect, it } from 'vitest';
import { prisma } from '../../src/db.js';
import request from '../request.js';
import { createTestGame, createTestUser } from '../helpers.js';

describe('Venue statistics API', () => {
  it('summarizes game-loan demand and confirmed reservation patterns for the owner', async () => {
    const admin = await createTestUser({ role: 'ADMIN' });
    const owner = await createTestUser();
    const borrower = await createTestUser();
    const anotherBorrower = await createTestUser();
    const popularGame = await createTestGame({ title: 'Frequently Borrowed Game' });
    const otherGame = await createTestGame({ title: 'Occasionally Borrowed Game' });
    const created = await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Statistics Venue', ownerId: owner.id });
    const venueProfileId = created.body.venueProfile.id as string;

    await request
      .patch(`/api/venues/${venueProfileId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        address: '1 Statistics Street',
        city: 'Brno',
        games: [
          {
            gameId: popularGame.id,
            availableToPlay: true,
            availableToRent: true,
            copyCount: 2,
          },
          {
            gameId: otherGame.id,
            availableToPlay: true,
            availableToRent: true,
            copyCount: 2,
          },
        ],
      });
    await request
      .post(`/api/venues/${venueProfileId}/publish`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    await prisma.venueProfile.update({
      where: { id: venueProfileId },
      data: { timeZone: 'UTC' },
    });

    const borrow = (gameId: string, token: string) =>
      request
        .post(`/api/venues/${venueProfileId}/game-loans`)
        .set('Authorization', `Bearer ${token}`)
        .send({ gameId });
    await Promise.all([
      borrow(popularGame.id, borrower.token),
      borrow(popularGame.id, anotherBorrower.token),
      borrow(otherGame.id, borrower.token),
    ]);

    const table = await prisma.venueTable.create({
      data: { venueProfileId, name: 'Statistics Table', capacity: 4 },
    });
    const hour = 60 * 60 * 1000;
    const day = 24 * hour;
    const firstReservationAt = new Date(Math.floor((Date.now() - 2 * day) / hour) * hour);
    const reservationDates = [
      firstReservationAt,
      new Date(firstReservationAt.getTime() - 7 * day),
      new Date(firstReservationAt.getTime() - day + hour),
      new Date(firstReservationAt.getTime() - 100 * day),
    ];
    await prisma.venueReservation.createMany({
      data: [
        ...reservationDates.map((startAt, index) => ({
          venueTableId: table.id,
          userId: borrower.id,
          startAt,
          endAt: new Date(startAt.getTime() + hour),
          partySize: 2,
          status: index === 2 ? ('CANCELLED' as const) : ('CONFIRMED' as const),
        })),
      ],
    });

    const stats = await request
      .get(`/api/venues/${venueProfileId}/statistics`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(stats.status).toBe(200);
    expect(stats.body.games).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          gameId: popularGame.id,
          totalLoans: 2,
          copyCount: 2,
          peakConcurrentLoans: 2,
          shouldAddCopies: true,
        }),
        expect.objectContaining({
          gameId: otherGame.id,
          totalLoans: 1,
          copyCount: 2,
          peakConcurrentLoans: 1,
          shouldAddCopies: false,
        }),
      ])
    );
    expect(stats.body.reservations.total).toBe(2);
    expect(stats.body.reservations.weekdays).toContainEqual(
      expect.objectContaining({ weekday: firstReservationAt.getUTCDay(), count: 2 })
    );
    expect(stats.body.reservations.startHours).toContainEqual(
      expect.objectContaining({ hour: firstReservationAt.getUTCHours(), count: 2 })
    );
  });

  it('requires the assigned owner to view statistics', async () => {
    const admin = await createTestUser({ role: 'ADMIN' });
    const owner = await createTestUser();
    const otherUser = await createTestUser();
    const created = await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Private Statistics Venue', ownerId: owner.id });
    const venueProfileId = created.body.venueProfile.id as string;

    const unauthenticated = await request.get(`/api/venues/${venueProfileId}/statistics`);
    const forbidden = await request
      .get(`/api/venues/${venueProfileId}/statistics`)
      .set('Authorization', `Bearer ${otherUser.token}`);
    const emptyStatistics = await request
      .get(`/api/venues/${venueProfileId}/statistics`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(unauthenticated.status).toBe(401);
    expect(forbidden.status).toBe(403);
    expect(emptyStatistics.status).toBe(200);
    expect(emptyStatistics.body.games).toEqual([]);
    expect(emptyStatistics.body.reservations.total).toBe(0);
  });
});
