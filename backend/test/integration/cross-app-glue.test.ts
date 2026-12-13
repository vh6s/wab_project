import { describe, expect, it } from 'vitest';
import { prisma } from '../../src/db.js';
import request from '../request.js';
import { createTestGame, createTestSession, createTestUser } from '../helpers.js';

async function createPublishedVenueWithTable(ownerId: string, name = 'Meeple Lounge') {
  const venue = await prisma.venueProfile.create({
    data: {
      name,
      ownerId,
      city: 'Praha',
      address: 'Hlavní 1',
      status: 'PUBLISHED',
      publishedAt: new Date(),
      tables: {
        create: {
          name: 'Stůl 1',
          capacity: 6,
          isActive: true,
        },
      },
    },
    include: { tables: true },
  });
  return { venue, table: venue.tables[0]! };
}

describe('Cross-App Glue (Generalized Notifications & Unified Profile)', () => {
  it('notifies seller and buyer on bazaar messages with bazaarListingId', async () => {
    const seller = await createTestUser({ username: 'BazaarSeller' });
    const buyer = await createTestUser({ username: 'BazaarBuyer' });
    const game = await createTestGame({ title: 'Scythe' });

    const listingRes = await request
      .post('/api/bazaar')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({
        title: 'Scythe CZ kompletní',
        price: 1200,
        condition: 'LIKE_NEW',
        city: 'Praha',
        gameId: game.id,
      });
    expect(listingRes.status).toBe(201);
    const listingId = listingRes.body.listing.id as string;

    // Buyer writes to seller
    const buyerMsg = await request
      .post(`/api/bazaar/${listingId}/messages`)
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ content: 'Je hra ještě dostupná?' });
    expect(buyerMsg.status).toBe(201);

    const sellerNotifs = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${seller.token}`);
    expect(sellerNotifs.status).toBe(200);
    expect(sellerNotifs.body.unreadCount).toBe(1);
    expect(sellerNotifs.body.notifications[0]).toEqual(
      expect.objectContaining({
        type: 'BAZAAR_MESSAGE_RECEIVED',
        bazaarListingId: listingId,
      })
    );

    // Buyer should NOT have notified themselves
    const buyerBeforeReply = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${buyer.token}`);
    expect(buyerBeforeReply.body.notifications).toHaveLength(0);

    // Seller replies to buyer
    const sellerReply = await request
      .post(`/api/bazaar/${listingId}/messages`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ buyerId: buyer.id, content: 'Ano, je k dispozici!' });
    expect(sellerReply.status).toBe(201);

    const buyerNotifs = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${buyer.token}`);
    expect(buyerNotifs.status).toBe(200);
    expect(buyerNotifs.body.unreadCount).toBe(1);
    expect(buyerNotifs.body.notifications[0]).toEqual(
      expect.objectContaining({
        type: 'BAZAAR_MESSAGE_RECEIVED',
        bazaarListingId: listingId,
      })
    );
  });

  it('notifies invited staff on venue employee invite and guests on staff-cancelled reservations', async () => {
    const owner = await createTestUser({ username: 'VenueBoss' });
    const employee = await createTestUser({ username: 'VenueHelper', email: 'helper@deskoverz.test' });
    const guest = await createTestUser({ username: 'VenueGuest' });

    const { venue, table } = await createPublishedVenueWithTable(owner.id, 'Dice Tavern');

    // Invite employee -> employee receives VENUE_EMPLOYEE_INVITED notification
    const inviteRes = await request
      .post(`/api/venues/${venue.id}/employees/invitations`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: employee.email });
    expect(inviteRes.status).toBe(201);

    const empNotifs = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${employee.token}`);
    expect(empNotifs.status).toBe(200);
    expect(empNotifs.body.notifications).toEqual([
      expect.objectContaining({
        type: 'VENUE_EMPLOYEE_INVITED',
        venueProfileId: venue.id,
      }),
    ]);

    // Create two future reservations for guest
    const startAt1 = new Date(Date.now() + 24 * 3600_000);
    const endAt1 = new Date(startAt1.getTime() + 2 * 3600_000);
    const startAt2 = new Date(Date.now() + 48 * 3600_000);
    const endAt2 = new Date(startAt2.getTime() + 2 * 3600_000);

    const res1 = await prisma.venueReservation.create({
      data: {
        venueTableId: table.id,
        userId: guest.id,
        startAt: startAt1,
        endAt: endAt1,
        partySize: 4,
        status: 'CONFIRMED',
      },
    });
    const res2 = await prisma.venueReservation.create({
      data: {
        venueTableId: table.id,
        userId: guest.id,
        startAt: startAt2,
        endAt: endAt2,
        partySize: 2,
        status: 'CONFIRMED',
      },
    });

    // Guest cancels their own reservation -> NO notification
    const selfCancel = await request
      .delete(`/api/venues/reservations/${res1.id}`)
      .set('Authorization', `Bearer ${guest.token}`);
    expect(selfCancel.status).toBe(204);

    const guestAfterSelfCancel = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${guest.token}`);
    expect(guestAfterSelfCancel.body.notifications).toHaveLength(0);

    // Venue owner cancels guest's second reservation -> guest receives VENUE_RESERVATION_CANCELLED
    const staffCancel = await request
      .delete(`/api/venues/${venue.id}/reservations/${res2.id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(staffCancel.status).toBe(204);

    const guestNotifs = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${guest.token}`);
    expect(guestNotifs.status).toBe(200);
    expect(guestNotifs.body.notifications).toEqual([
      expect.objectContaining({
        type: 'VENUE_RESERVATION_CANCELLED',
        venueProfileId: venue.id,
      }),
    ]);
  });

  it('notifies participants on tournament start and host when a player joins a session', async () => {
    const organizer = await createTestUser({ username: 'TourneyBoss' });
    const player1 = await createTestUser({ username: 'PlayerOne' });
    const player2 = await createTestUser({ username: 'PlayerTwo' });
    const game = await createTestGame({ title: 'Terraforming Mars' });

    // Create & start tournament
    const tourneyRes = await request
      .post('/api/tournaments')
      .set('Authorization', `Bearer ${organizer.token}`)
      .send({
        title: 'Mars Cup',
        gameId: game.id,
        startTime: new Date(Date.now() + 86400_000).toISOString(),
        minParticipants: 2,
        maxParticipants: 8,
      });
    expect(tourneyRes.status).toBe(201);
    const tournamentId = tourneyRes.body.tournament.id as string;

    await request
      .post(`/api/tournaments/${tournamentId}/register`)
      .set('Authorization', `Bearer ${organizer.token}`);
    await request
      .post(`/api/tournaments/${tournamentId}/register`)
      .set('Authorization', `Bearer ${player1.token}`);
    await request
      .post(`/api/tournaments/${tournamentId}/register`)
      .set('Authorization', `Bearer ${player2.token}`);

    const startRes = await request
      .post(`/api/tournaments/${tournamentId}/start`)
      .set('Authorization', `Bearer ${organizer.token}`);
    expect(startRes.status).toBe(200);

    const p1Notifs = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${player1.token}`);
    const p2Notifs = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${player2.token}`);
    const orgNotifs = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${organizer.token}`);

    expect(p1Notifs.body.notifications).toEqual([
      expect.objectContaining({ type: 'TOURNAMENT_STARTED', tournamentId }),
    ]);
    expect(p2Notifs.body.notifications).toEqual([
      expect.objectContaining({ type: 'TOURNAMENT_STARTED', tournamentId }),
    ]);
    expect(orgNotifs.body.notifications).toHaveLength(0);

    // Player joins session -> host gets SESSION_PLAYER_JOINED
    const session = await createTestSession({
      hostId: organizer.id,
      gameId: game.id,
      title: 'Evening Mars',
    });

    const joinRes = await request
      .post(`/api/sessions/${session.id}/join`)
      .set('Authorization', `Bearer ${player1.token}`);
    expect(joinRes.status).toBe(201);

    const hostNotifs = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${organizer.token}`);
    expect(hostNotifs.body.notifications).toEqual([
      expect.objectContaining({
        type: 'SESSION_PLAYER_JOINED',
        sessionId: session.id,
      }),
    ]);
  });

  it('marks all notifications as read for the authenticated user via PATCH /api/notifications/read-all', async () => {
    const userA = await createTestUser();
    const userB = await createTestUser();
    const game = await createTestGame();
    const session = await createTestSession({ hostId: userA.id, gameId: game.id });

    await prisma.notification.createMany({
      data: [
        {
          userId: userA.id,
          type: 'SESSION_PLAYER_JOINED',
          title: 'První',
          message: 'Zpráva 1',
          sessionId: session.id,
        },
        {
          userId: userA.id,
          type: 'SESSION_PLAYER_JOINED',
          title: 'Druhá',
          message: 'Zpráva 2',
          sessionId: session.id,
        },
        {
          userId: userB.id,
          type: 'SESSION_PLAYER_JOINED',
          title: 'Cizí',
          message: 'Zpráva B',
          sessionId: session.id,
        },
      ],
    });

    const unauth = await request.patch('/api/notifications/read-all');
    expect(unauth.status).toBe(401);

    const markAll = await request
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(markAll.status).toBe(200);
    expect(markAll.body.updatedCount).toBe(2);

    const userANotifs = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(userANotifs.body.unreadCount).toBe(0);

    const userBNotifs = await request
      .get('/api/notifications')
      .set('Authorization', `Bearer ${userB.token}`);
    expect(userBNotifs.body.unreadCount).toBe(1);
  });

  it('includes upcomingReservations, activeLoans, and activeListings in GET /api/users/me/profile', async () => {
    const owner = await createTestUser();
    const player = await createTestUser();
    const game = await createTestGame({ title: 'Ark Nova' });
    const { venue, table } = await createPublishedVenueWithTable(owner.id, 'Board Hub');

    const futureStart = new Date(Date.now() + 24 * 3600_000);
    const futureEnd = new Date(futureStart.getTime() + 2 * 3600_000);
    const pastStart = new Date(Date.now() - 48 * 3600_000);
    const pastEnd = new Date(pastStart.getTime() + 2 * 3600_000);

    const upcomingRes = await prisma.venueReservation.create({
      data: {
        venueTableId: table.id,
        userId: player.id,
        startAt: futureStart,
        endAt: futureEnd,
        partySize: 4,
        status: 'CONFIRMED',
      },
    });
    // Past & cancelled reservations should be excluded
    await prisma.venueReservation.createMany({
      data: [
        {
          venueTableId: table.id,
          userId: player.id,
          startAt: pastStart,
          endAt: pastEnd,
          partySize: 2,
          status: 'CONFIRMED',
        },
        {
          venueTableId: table.id,
          userId: player.id,
          startAt: new Date(Date.now() + 72 * 3600_000),
          endAt: new Date(Date.now() + 74 * 3600_000),
          partySize: 2,
          status: 'CANCELLED',
        },
      ],
    });

    const activeLoan = await prisma.venueGameLoan.create({
      data: {
        venueProfileId: venue.id,
        gameId: game.id,
        userId: player.id,
        status: 'BORROWED',
        dueAt: new Date(Date.now() + 5 * 24 * 3600_000),
      },
    });
    // Returned loan should be excluded
    await prisma.venueGameLoan.create({
      data: {
        venueProfileId: venue.id,
        gameId: game.id,
        userId: player.id,
        status: 'RETURNED',
        dueAt: new Date(Date.now() - 2 * 24 * 3600_000),
        returnedAt: new Date(),
      },
    });

    const activeListing = await prisma.bazaarListing.create({
      data: {
        title: 'Ark Nova jako nová',
        price: 1450,
        condition: 'LIKE_NEW',
        city: 'Brno',
        status: 'ACTIVE',
        gameId: game.id,
        sellerId: player.id,
      },
    });
    // Sold listing should be excluded
    await prisma.bazaarListing.create({
      data: {
        title: 'Prodáno',
        price: 500,
        condition: 'GOOD',
        status: 'SOLD',
        sellerId: player.id,
      },
    });

    const profileRes = await request
      .get('/api/users/me/profile')
      .set('Authorization', `Bearer ${player.token}`);

    expect(profileRes.status).toBe(200);
    expect(profileRes.body.upcomingReservations).toEqual([
      expect.objectContaining({ id: upcomingRes.id, partySize: 4 }),
    ]);
    expect(profileRes.body.activeLoans).toEqual([
      expect.objectContaining({
        id: activeLoan.id,
        status: 'BORROWED',
        game: expect.objectContaining({ id: game.id, title: 'Ark Nova' }),
      }),
    ]);
    expect(profileRes.body.activeListings).toEqual([
      expect.objectContaining({
        id: activeListing.id,
        title: 'Ark Nova jako nová',
        price: 1450,
      }),
    ]);
  });
});
