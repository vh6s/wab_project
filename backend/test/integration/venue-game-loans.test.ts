import { describe, expect, it } from 'vitest';
import request from '../request.js';
import { createTestGame, createTestUser } from '../helpers.js';

async function createVenueWithRentableGame(copyCount = 2) {
  const admin = await createTestUser({ role: 'ADMIN' });
  const owner = await createTestUser();
  const borrower = await createTestUser();
  const anotherBorrower = await createTestUser();
  const game = await createTestGame({ title: 'Borrowable Game' });
  const created = await request
    .post('/api/admin/venues')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: 'Borrowing Venue', ownerId: owner.id });
  const venueProfileId = created.body.venueProfile.id as string;

  const updated = await request
    .patch(`/api/venues/${venueProfileId}`)
    .set('Authorization', `Bearer ${owner.token}`)
    .send({
      address: '1 Lending Street',
      city: 'Brno',
      games: [
        {
          gameId: game.id,
          availableToPlay: true,
          availableToRent: true,
          copyCount,
        },
      ],
    });
  expect(updated.status).toBe(200);
  await request
    .post(`/api/venues/${venueProfileId}/publish`)
    .set('Authorization', `Bearer ${owner.token}`)
    .send({});

  return { owner, borrower, anotherBorrower, game, venueProfileId };
}

describe('Venue game loans API', () => {
  it('immediately lends an available copy for seven days and releases it when the owner marks it returned', async () => {
    const { owner, borrower, anotherBorrower, game, venueProfileId } =
      await createVenueWithRentableGame(2);
    const firstLoanResponse = await request
      .post(`/api/venues/${venueProfileId}/game-loans`)
      .set('Authorization', `Bearer ${borrower.token}`)
      .send({ gameId: game.id });

    expect(firstLoanResponse.status).toBe(201);
    const firstLoan = firstLoanResponse.body.loan;
    expect(firstLoan).toMatchObject({
      status: 'BORROWED',
      game: { id: game.id, title: 'Borrowable Game' },
      user: { id: borrower.id },
    });
    expect(new Date(firstLoan.dueAt).getTime() - new Date(firstLoan.borrowedAt).getTime()).toBe(
      7 * 24 * 60 * 60 * 1000
    );

    const afterFirstBorrow = await request.get(`/api/venues/${venueProfileId}`);
    expect(afterFirstBorrow.body.venueProfile.games[0]).toMatchObject({
      gameId: game.id,
      copyCount: 2,
      availableCopies: 1,
    });

    const myLoans = await request
      .get('/api/venues/game-loans/mine')
      .set('Authorization', `Bearer ${borrower.token}`);
    expect(myLoans.status).toBe(200);
    expect(myLoans.body.loans).toEqual([
      expect.objectContaining({ id: firstLoan.id, status: 'BORROWED' }),
    ]);

    const ownerLoans = await request
      .get(`/api/venues/${venueProfileId}/game-loans`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerLoans.status).toBe(200);
    expect(ownerLoans.body.loans).toEqual([
      expect.objectContaining({
        id: firstLoan.id,
        user: expect.objectContaining({ id: borrower.id }),
      }),
    ]);

    const secondLoan = await request
      .post(`/api/venues/${venueProfileId}/game-loans`)
      .set('Authorization', `Bearer ${anotherBorrower.token}`)
      .send({ gameId: game.id });
    const unavailableCopy = await request
      .post(`/api/venues/${venueProfileId}/game-loans`)
      .set('Authorization', `Bearer ${anotherBorrower.token}`)
      .send({ gameId: game.id });

    expect(secondLoan.status).toBe(201);
    expect(unavailableCopy.status).toBe(409);

    const invalidCopyCountUpdate = await request
      .patch(`/api/venues/${venueProfileId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        games: [
          {
            gameId: game.id,
            availableToPlay: true,
            availableToRent: true,
            copyCount: 1,
          },
        ],
      });
    expect(invalidCopyCountUpdate.status).toBe(409);

    const returned = await request
      .patch(`/api/venues/${venueProfileId}/game-loans/${firstLoan.id}/return`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    expect(returned.status).toBe(200);
    expect(returned.body.loan).toMatchObject({ status: 'RETURNED', returnedAt: expect.any(String) });

    const afterReturn = await request.get(`/api/venues/${venueProfileId}`);
    expect(afterReturn.body.venueProfile.games[0].availableCopies).toBe(1);
  });

  it('requires authentication to borrow and allows only the venue owner to record returns', async () => {
    const { borrower, game, venueProfileId } = await createVenueWithRentableGame();
    const unauthenticatedBorrow = await request
      .post(`/api/venues/${venueProfileId}/game-loans`)
      .send({ gameId: game.id });
    const loan = await request
      .post(`/api/venues/${venueProfileId}/game-loans`)
      .set('Authorization', `Bearer ${borrower.token}`)
      .send({ gameId: game.id });
    const unauthorizedReturn = await request
      .patch(`/api/venues/${venueProfileId}/game-loans/${loan.body.loan?.id}/return`)
      .set('Authorization', `Bearer ${borrower.token}`)
      .send({});

    expect(unauthenticatedBorrow.status).toBe(401);
    expect(loan.status).toBe(201);
    expect(unauthorizedReturn.status).toBe(403);
  });

  it('does not oversubscribe a single copy when borrowers request it concurrently', async () => {
    const { borrower, anotherBorrower, game, venueProfileId } = await createVenueWithRentableGame(1);
    const borrow = (token: string) =>
      request
        .post(`/api/venues/${venueProfileId}/game-loans`)
        .set('Authorization', `Bearer ${token}`)
        .send({ gameId: game.id });

    const results = await Promise.all([borrow(borrower.token), borrow(anotherBorrower.token)]);
    expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
  });
});
