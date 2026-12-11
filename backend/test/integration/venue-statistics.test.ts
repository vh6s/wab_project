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
    const unusedGame = await createTestGame({ title: 'Never Borrowed Game' });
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
          {
            gameId: unusedGame.id,
            availableToPlay: true,
            availableToRent: true,
            copyCount: 1,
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
    const [loan1, loan2, loan3] = await Promise.all([
      borrow(popularGame.id, borrower.token),
      borrow(popularGame.id, anotherBorrower.token),
      borrow(otherGame.id, borrower.token),
    ]);
    const hour = 60 * 60 * 1000;
    const day = 24 * hour;
    // Mark loan3 as returned on time, and loan2 as overdue
    await prisma.venueGameLoan.update({
      where: { id: loan3.body.loan.id as string },
      data: {
        status: 'RETURNED',
        borrowedAt: new Date(Date.now() - 2 * hour),
        returnedAt: new Date(Date.now() - hour),
        dueAt: new Date(Date.now() + 7 * day),
      },
    });
    await prisma.venueGameLoan.update({
      where: { id: loan2.body.loan.id as string },
      data: {
        dueAt: new Date(Date.now() - day),
      },
    });
    expect(loan1.status).toBe(201);

    const table = await prisma.venueTable.create({
      data: { venueProfileId, name: 'Statistics Table', capacity: 4 },
    });
    const firstReservationAt = new Date(Math.floor((Date.now() - 2 * day) / hour) * hour);
    const reservationDates = [
      firstReservationAt,
      new Date(firstReservationAt.getTime() - 7 * day),
      new Date(firstReservationAt.getTime() - day + hour),
      new Date(firstReservationAt.getTime() - 45 * day),
      new Date(firstReservationAt.getTime() - 100 * day),
    ];
    await prisma.venueReservation.createMany({
      data: [
        ...reservationDates.map((startAt, index) => ({
          venueTableId: table.id,
          userId: index === 3 ? anotherBorrower.id : borrower.id,
          startAt,
          endAt: new Date(startAt.getTime() + hour),
          partySize: index === 3 ? 4 : 2,
          status: index === 2 ? ('CANCELLED' as const) : ('CONFIRMED' as const),
        })),
      ],
    });

    const stats = await request
      .get(`/api/venues/${venueProfileId}/statistics`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(stats.status).toBe(200);
    expect(stats.body.period.days).toBe(90);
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
    expect(stats.body.reservations.total).toBe(3);
    expect(stats.body.reservations.confirmed).toBe(3);
    expect(stats.body.reservations.cancelled).toBe(1);
    expect(stats.body.reservations.cancellationRate).toBe(25);
    expect(stats.body.reservations.totalGuests).toBe(8);
    expect(stats.body.reservations.averagePartySize).toBe(2.7);
    expect(stats.body.reservations.seatUtilizationRate).toBe(66.7);
    expect(stats.body.reservations.uniqueCustomers).toBe(2);
    expect(stats.body.reservations.repeatCustomers).toBe(1);
    expect(stats.body.reservations.repeatCustomerRate).toBe(50);
    expect(stats.body.reservations.weeklyTrend.length).toBeGreaterThan(0);
    expect(stats.body.reservations.weekdays).toContainEqual(
      expect.objectContaining({ weekday: firstReservationAt.getUTCDay(), count: 2 })
    );
    expect(stats.body.reservations.startHours).toContainEqual(
      expect.objectContaining({ hour: firstReservationAt.getUTCHours(), count: 3 })
    );
    expect(stats.body.loans).toEqual({
      total: 3,
      active: 2,
      overdue: 1,
      returned: 1,
      onTimeReturnRate: 100,
      unusedGamesCount: 1,
    });

    const stats30 = await request
      .get(`/api/venues/${venueProfileId}/statistics?days=30`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(stats30.status).toBe(200);
    expect(stats30.body.period.days).toBe(30);
    expect(stats30.body.reservations.total).toBe(2);

    const invalidDays = await request
      .get(`/api/venues/${venueProfileId}/statistics?days=7`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(invalidDays.status).toBe(400);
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
