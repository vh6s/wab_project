import { describe, expect, it } from 'vitest';
import request from '../request.js';
import { createTestGame, createTestUser } from '../helpers.js';

const openingHours = Array.from({ length: 7 }, (_, weekday) => ({
  weekday,
  isClosed: false,
  openTime: '09:00',
  closeTime: '12:00',
}));

function getFutureLocalDate(daysAhead = 3): string {
  const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Prague',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

async function createVenueWithBookingSetup() {
  const admin = await createTestUser({ role: 'ADMIN' });
  const owner = await createTestUser();
  const guest = await createTestUser();
  const game = await createTestGame();
  const created = await request
    .post('/api/admin/venues')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: 'Booking Venue', ownerId: owner.id });
  const venueProfileId = created.body.venueProfile.id as string;

  await request
    .patch(`/api/venues/${venueProfileId}`)
    .set('Authorization', `Bearer ${owner.token}`)
    .send({
      address: '1 Table Street',
      city: 'Brno',
      games: [{ gameId: game.id, availableToPlay: true, availableToRent: false }],
    });
  await request
    .post(`/api/venues/${venueProfileId}/publish`)
    .set('Authorization', `Bearer ${owner.token}`)
    .send({});
  const settings = await request
    .put(`/api/venues/${venueProfileId}/booking-settings`)
    .set('Authorization', `Bearer ${owner.token}`)
    .send({ timeZone: 'Europe/Prague', openingHours });
  const smallTable = await request
    .post(`/api/venues/${venueProfileId}/tables`)
    .set('Authorization', `Bearer ${owner.token}`)
    .send({ name: 'Small Table', capacity: 4 });
  const largeTable = await request
    .post(`/api/venues/${venueProfileId}/tables`)
    .set('Authorization', `Bearer ${owner.token}`)
    .send({ name: 'Large Table', capacity: 6 });

  return {
    owner,
    guest,
    venueProfileId,
    settings,
    smallTable,
    largeTable,
  };
}

describe('Venue table reservations API', () => {
  it('offers capacity-matched slots and immediately confirms a reservation', async () => {
    const { owner, guest, venueProfileId, smallTable, largeTable } =
      await createVenueWithBookingSetup();
    const date = getFutureLocalDate();
    const availability = await request.get(
      `/api/venues/${venueProfileId}/availability?date=${date}&durationMinutes=90&partySize=5`
    );

    expect(availability.status).toBe(200);
    expect(availability.body.slots.length).toBeGreaterThan(0);
    expect(availability.body.slots[0].tables).toEqual([
      expect.objectContaining({
        id: largeTable.body.table.id,
        capacity: 6,
        isAvailable: true,
      }),
    ]);

    const slot = availability.body.slots[0];
    const reservation = await request
      .post(`/api/venues/${venueProfileId}/reservations`)
      .set('Authorization', `Bearer ${guest.token}`)
      .send({
        tableId: largeTable.body.table.id,
        startAt: slot.startAt,
        durationMinutes: 90,
        partySize: 5,
      });

    expect(reservation.status).toBe(201);
    expect(reservation.body.reservation).toMatchObject({
      status: 'CONFIRMED',
      partySize: 5,
      table: { id: largeTable.body.table.id, name: 'Large Table' },
      user: { id: guest.id },
    });

    const availabilityAfterBooking = await request.get(
      `/api/venues/${venueProfileId}/availability?date=${date}&durationMinutes=90&partySize=5`
    );
    expect(availabilityAfterBooking.body.slots).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          startAt: slot.startAt,
          tables: [
            expect.objectContaining({
              id: largeTable.body.table.id,
              isAvailable: false,
            }),
          ],
        }),
      ])
    );

    const ownerReservations = await request
      .get(`/api/venues/${venueProfileId}/reservations`)
      .set('Authorization', `Bearer ${owner.token}`);
    const guestReservations = await request
      .get('/api/venues/reservations/mine')
      .set('Authorization', `Bearer ${guest.token}`);
    const conflictingBooking = await request
      .post(`/api/venues/${venueProfileId}/reservations`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        tableId: largeTable.body.table.id,
        startAt: slot.startAt,
        durationMinutes: 60,
        partySize: 2,
      });

    expect(ownerReservations.body.reservations).toHaveLength(1);
    expect(guestReservations.body.reservations).toHaveLength(1);
    expect(conflictingBooking.status).toBe(409);

    const unavailableTable = await request
      .patch(`/api/venues/${venueProfileId}/tables/${largeTable.body.table.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ isActive: false });
    expect(unavailableTable.status).toBe(409);

    const adjacentBooking = await request
      .post(`/api/venues/${venueProfileId}/reservations`)
      .set('Authorization', `Bearer ${guest.token}`)
      .send({
        tableId: largeTable.body.table.id,
        startAt: reservation.body.reservation.endAt,
        durationMinutes: 60,
        partySize: 2,
      });
    expect(adjacentBooking.status).toBe(201);
    const ownerCancelled = await request
      .delete(`/api/venues/${venueProfileId}/reservations/${adjacentBooking.body.reservation.id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerCancelled.status).toBe(204);

    const cancelled = await request
      .delete(`/api/venues/reservations/${reservation.body.reservation.id}`)
      .set('Authorization', `Bearer ${guest.token}`);
    expect(cancelled.status).toBe(204);
    const availabilityAfterCancellation = await request.get(
      `/api/venues/${venueProfileId}/availability?date=${date}&durationMinutes=90&partySize=5`
    );
    expect(availabilityAfterCancellation.body.slots[0].tables).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: largeTable.body.table.id, isAvailable: true }),
      ])
    );
  });

  it('rejects bookings outside the configured hours, beyond the booking window, or over capacity', async () => {
    const { guest, venueProfileId, largeTable } = await createVenueWithBookingSetup();
    const date = getFutureLocalDate();
    const availability = await request.get(
      `/api/venues/${venueProfileId}/availability?date=${date}&durationMinutes=60&partySize=2`
    );
    const slot = availability.body.slots[0];
    const outsideHours = await request
      .post(`/api/venues/${venueProfileId}/reservations`)
      .set('Authorization', `Bearer ${guest.token}`)
      .send({
        tableId: largeTable.body.table.id,
        startAt: new Date(new Date(slot.startAt).getTime() - 60 * 60 * 1000).toISOString(),
        durationMinutes: 60,
        partySize: 2,
      });
    const beyondWindow = await request
      .post(`/api/venues/${venueProfileId}/reservations`)
      .set('Authorization', `Bearer ${guest.token}`)
      .send({
        tableId: largeTable.body.table.id,
        startAt: new Date(Date.now() + 61 * 24 * 60 * 60 * 1000).toISOString(),
        durationMinutes: 60,
        partySize: 2,
      });
    const invalidDate = await request.get(
      `/api/venues/${venueProfileId}/availability?date=not-a-date&durationMinutes=60&partySize=2`
    );
    const overCapacity = await request
      .post(`/api/venues/${venueProfileId}/reservations`)
      .set('Authorization', `Bearer ${guest.token}`)
      .send({
        tableId: largeTable.body.table.id,
        startAt: slot.startAt,
        durationMinutes: 60,
        partySize: 7,
      });

    expect(outsideHours.status).toBe(409);
    expect(beyondWindow.status).toBe(400);
    expect(overCapacity.status).toBe(409);
    expect(invalidDate.status).toBe(400);
  });

  it('restricts venue setup and reservation management to the right users', async () => {
    const { owner, guest, venueProfileId, settings } = await createVenueWithBookingSetup();
    const otherUser = await createTestUser();
    const forbiddenSettings = await request
      .put(`/api/venues/${venueProfileId}/booking-settings`)
      .set('Authorization', `Bearer ${otherUser.token}`)
      .send({ timeZone: 'Europe/Prague', openingHours });
    const anonymousSettings = await request.get(
      `/api/venues/${venueProfileId}/booking-settings`
    );
    const availability = await request.get(
      `/api/venues/${venueProfileId}/availability?date=${getFutureLocalDate()}&durationMinutes=60&partySize=2`
    );
    const reservation = await request
      .post(`/api/venues/${venueProfileId}/reservations`)
      .set('Authorization', `Bearer ${guest.token}`)
      .send({
        tableId: availability.body.slots[0].tables[0].id,
        startAt: availability.body.slots[0].startAt,
        durationMinutes: 60,
        partySize: 2,
      });
    const ownReservations = await request
      .get('/api/venues/reservations/mine')
      .set('Authorization', `Bearer ${guest.token}`);
    const emptyOtherReservations = await request
      .get('/api/venues/reservations/mine')
      .set('Authorization', `Bearer ${otherUser.token}`);
    const forbiddenCancel = await request
      .delete(`/api/venues/reservations/${reservation.body.reservation.id}`)
      .set('Authorization', `Bearer ${otherUser.token}`);
    const ownerCancel = await request
      .delete(`/api/venues/${venueProfileId}/reservations/${reservation.body.reservation.id}`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(settings.status).toBe(200);
    expect(reservation.status).toBe(201);
    expect(forbiddenSettings.status).toBe(403);
    expect(anonymousSettings.status).toBe(401);
    expect(ownReservations.body.reservations).toHaveLength(1);
    expect(emptyOtherReservations.body.reservations).toEqual([]);
    expect(forbiddenCancel.status).toBe(403);
    expect(ownerCancel.status).toBe(204);
  });

  it('allows only one simultaneous booking for the same table and time', async () => {
    const { guest, venueProfileId, largeTable } = await createVenueWithBookingSetup();
    const otherGuest = await createTestUser();
    const date = getFutureLocalDate();
    const availability = await request.get(
      `/api/venues/${venueProfileId}/availability?date=${date}&durationMinutes=60&partySize=2`
    );
    const slot = availability.body.slots[0];
    const book = (token: string) =>
      request
        .post(`/api/venues/${venueProfileId}/reservations`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          tableId: largeTable.body.table.id,
          startAt: slot.startAt,
          durationMinutes: 60,
          partySize: 2,
        });

    const responses = await Promise.all([book(guest.token), book(otherGuest.token)]);
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
  });
});
