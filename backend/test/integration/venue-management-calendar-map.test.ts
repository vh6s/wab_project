import { describe, expect, it } from 'vitest';
import request from '../request.js';
import { createTestGame, createTestUser } from '../helpers.js';

const openingHours = Array.from({ length: 7 }, (_, weekday) => ({
  weekday,
  isClosed: weekday === 0,
  openTime: weekday === 0 ? null : '10:00',
  closeTime: weekday === 0 ? null : '14:00',
}));

function getFutureDateInMonth(daysAhead = 4): { date: string; month: string } {
  const now = new Date();
  const target = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
  if (target.getUTCDay() === 0) {
    target.setUTCDate(target.getUTCDate() + 1);
  }
  const iso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Prague',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(target);
  return { date: iso, month: iso.slice(0, 7) };
}

async function seedPublishedVenue(options: {
  name: string;
  city: string;
  address: string;
  latitude?: number;
  longitude?: number;
  withTable?: boolean;
  availableToRent?: boolean;
  gameTitle?: string;
}) {
  const admin = await createTestUser({ role: 'ADMIN' });
  const owner = await createTestUser();
  const game = await createTestGame({ title: options.gameTitle ?? `${options.name} Game` });
  const created = await request
    .post('/api/admin/venues')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: options.name, ownerId: owner.id });
  const venueId = created.body.venueProfile.id as string;

  await request
    .patch(`/api/venues/${venueId}`)
    .set('Authorization', `Bearer ${owner.token}`)
    .send({
      address: options.address,
      city: options.city,
      ...(options.latitude !== undefined && options.longitude !== undefined
        ? { latitude: options.latitude, longitude: options.longitude }
        : {}),
      games: [
        {
          gameId: game.id,
          availableToPlay: true,
          availableToRent: options.availableToRent ?? false,
          copyCount: 2,
        },
      ],
    });
  await request.post(`/api/venues/${venueId}/publish`).set('Authorization', `Bearer ${owner.token}`).send({});
  await request
    .put(`/api/venues/${venueId}/booking-settings`)
    .set('Authorization', `Bearer ${owner.token}`)
    .send({ timeZone: 'Europe/Prague', openingHours });

  let tableId: string | null = null;
  if (options.withTable !== false) {
    const tbl = await request
      .post(`/api/venues/${venueId}/tables`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Hlavní stůl', capacity: 4 });
    tableId = tbl.body.table.id as string;
  }

  return { admin, owner, game, venueId, tableId };
}

describe('Venue map, location filtering, calendar & staff management', () => {
  it('validates coordinates, supports geocoding, and filters venues by proximity and features', async () => {
    const brno = await seedPublishedVenue({
      name: 'Brno Deskoherna',
      city: 'Brno',
      address: 'Kounicova 12',
      latitude: 49.1951,
      longitude: 16.6068,
      availableToRent: true,
      gameTitle: 'Gloomhaven CZ',
    });
    await seedPublishedVenue({
      name: 'Praha Klub',
      city: 'Praha',
      address: 'Korunní 20',
      latitude: 50.0755,
      longitude: 14.4378,
      withTable: false,
      availableToRent: false,
      gameTitle: 'Catan CZ',
    });

    const partialCoords = await request
      .patch(`/api/venues/${brno.venueId}`)
      .set('Authorization', `Bearer ${brno.owner.token}`)
      .send({ latitude: 49.2, longitude: null });
    expect(partialCoords.status).toBe(400);

    const nearby = await request.get('/api/venues?lat=49.19&lng=16.61&radiusKm=25&hasTables=true&hasRentals=true');
    expect(nearby.status).toBe(200);
    expect(nearby.body.cities).toEqual(expect.arrayContaining(['Brno', 'Praha']));
    expect(nearby.body.venueProfiles).toHaveLength(1);
    expect(nearby.body.venueProfiles[0]).toMatchObject({
      id: brno.venueId,
      latitude: 49.1951,
      longitude: 16.6068,
    });
    expect(nearby.body.venueProfiles[0].distanceKm).toBeTypeOf('number');
    expect(nearby.body.venueProfiles[0].openingHours).toHaveLength(7);
    expect(nearby.body.venueProfiles[0].tables).toHaveLength(1);

    const byGameSearch = await request.get('/api/venues?search=Gloomhaven');
    expect(byGameSearch.body.venueProfiles.map((v: { id: string }) => v.id)).toEqual([brno.venueId]);

    const geocodeOk = await request.get('/api/venues/geocode?q=Brno');
    const geocodeBad = await request.get('/api/venues/geocode?q=a');
    expect(geocodeOk.status).toBe(200);
    expect(geocodeOk.body.results.length).toBeGreaterThan(0);
    expect(geocodeOk.body.results[0]).toMatchObject({ latitude: expect.any(Number), longitude: expect.any(Number) });
    expect(geocodeBad.status).toBe(400);
  });

  it('provides a monthly availability calendar and persists optional reservation notes', async () => {
    const guest = await createTestUser();
    const { venueId, tableId } = await seedPublishedVenue({ name: 'Calendar Cafe', city: 'Brno', address: 'Náměstí 1' });
    const { date, month } = getFutureDateInMonth(4);

    const cal = await request.get(`/api/venues/${venueId}/availability/calendar?month=${month}&durationMinutes=120&partySize=4`);
    expect(cal.status).toBe(200);
    expect(cal.body.days).toEqual(
      expect.arrayContaining([expect.objectContaining({ date, status: 'AVAILABLE' })])
    );

    const badMonth = await request.get(`/api/venues/${venueId}/availability/calendar?month=bad`);
    expect(badMonth.status).toBe(400);

    const slots = await request.get(`/api/venues/${venueId}/availability?date=${date}&durationMinutes=120&partySize=4`);
    const booked = await request
      .post(`/api/venues/${venueId}/reservations`)
      .set('Authorization', `Bearer ${guest.token}`)
      .send({ tableId, startAt: slots.body.slots[0].startAt, durationMinutes: 120, partySize: 4, note: 'Přineseme vlastní figurky' });
    expect(booked.status).toBe(201);
    expect(booked.body.reservation.note).toBe('Přineseme vlastní figurky');
  });

  it('grants active employees operational access to schedule, reservations, and loans while restricting owner-only actions', async () => {
    const employee = await createTestUser({ email: 'staff@deskoverz.test' });
    const stranger = await createTestUser();
    const guest = await createTestUser();
    const { owner, game, venueId, tableId } = await seedPublishedVenue({
      name: 'Team Cafe',
      city: 'Ostrava',
      address: 'Stodolní 5',
      availableToRent: true,
    });
    const { date } = getFutureDateInMonth(5);

    await request.post(`/api/venues/${venueId}/employees/invitations`).set('Authorization', `Bearer ${owner.token}`).send({ email: employee.email });
    await request.post(`/api/venues/invitations/${venueId}/accept`).set('Authorization', `Bearer ${employee.token}`).send({});

    const slots = await request.get(`/api/venues/${venueId}/availability?date=${date}&durationMinutes=60&partySize=2`);
    await request
      .post(`/api/venues/${venueId}/reservations`)
      .set('Authorization', `Bearer ${guest.token}`)
      .send({ tableId, startAt: slots.body.slots[0].startAt, durationMinutes: 60, partySize: 2, note: 'Poznámka' });
    const loan = await request.post(`/api/venues/${venueId}/game-loans`).set('Authorization', `Bearer ${guest.token}`).send({ gameId: game.id });

    const ownerPublic = await request.get(`/api/venues/${venueId}`).set('Authorization', `Bearer ${owner.token}`);
    expect(ownerPublic.body.venueProfile.ownerId).toBeUndefined();
    expect(ownerPublic.body.viewerAccess).toEqual({ canManage: true, role: 'OWNER' });

    const empManage = await request.get(`/api/venues/${venueId}/manage`).set('Authorization', `Bearer ${employee.token}`);
    const empSchedule = await request.get(`/api/venues/${venueId}/schedule?date=${date}`).set('Authorization', `Bearer ${employee.token}`);
    const empReturn = await request.patch(`/api/venues/${venueId}/game-loans/${loan.body.loan.id}/return`).set('Authorization', `Bearer ${employee.token}`).send({});
    const empEditForbidden = await request.patch(`/api/venues/${venueId}`).set('Authorization', `Bearer ${employee.token}`).send({ city: 'Zlín' });
    const strangerSchedule = await request.get(`/api/venues/${venueId}/schedule?date=${date}`).set('Authorization', `Bearer ${stranger.token}`);
    const anonManage = await request.get(`/api/venues/${venueId}/manage`);

    expect(empManage.status).toBe(200);
    expect(empManage.body.accessRole).toBe('EMPLOYEE');
    expect(empSchedule.status).toBe(200);
    expect(empSchedule.body.reservations).toHaveLength(1);
    expect(empSchedule.body.reservations[0].note).toBe('Poznámka');
    expect(empReturn.status).toBe(200);
    expect(empEditForbidden.status).toBe(403);
    expect(strangerSchedule.status).toBe(403);
    expect(anonManage.status).toBe(401);
  });

  it('supports editing/deleting tables safely and admin venue listing/reassignment', async () => {
    const newOwner = await createTestUser();
    const guest = await createTestUser();
    const { admin, owner, venueId, tableId } = await seedPublishedVenue({ name: 'Table Edit Venue', city: 'Plzeň', address: 'Americká 3' });
    const { date } = getFutureDateInMonth(6);

    const extraTable = await request
      .post(`/api/venues/${venueId}/tables`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Dočasný stůl', capacity: 2 });
    const slots = await request.get(`/api/venues/${venueId}/availability?date=${date}&durationMinutes=60&partySize=4`);
    await request
      .post(`/api/venues/${venueId}/reservations`)
      .set('Authorization', `Bearer ${guest.token}`)
      .send({ tableId, startAt: slots.body.slots[0].startAt, durationMinutes: 60, partySize: 4 });

    const invalidShrink = await request
      .patch(`/api/venues/${venueId}/tables/${tableId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Velký stůl', capacity: 2 });
    const validRename = await request
      .patch(`/api/venues/${venueId}/tables/${tableId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Velký stůl VIP', capacity: 6 });
    const deleteReserved = await request.delete(`/api/venues/${venueId}/tables/${tableId}`).set('Authorization', `Bearer ${owner.token}`);
    const deleteUnused = await request.delete(`/api/venues/${venueId}/tables/${extraTable.body.table.id}`).set('Authorization', `Bearer ${owner.token}`);

    expect(invalidShrink.status).toBe(409);
    expect(validRename.status).toBe(200);
    expect(validRename.body.table).toMatchObject({ name: 'Velký stůl VIP', capacity: 6 });
    expect(deleteReserved.status).toBe(409);
    expect(deleteUnused.status).toBe(204);

    const adminList = await request.get('/api/admin/venues').set('Authorization', `Bearer ${admin.token}`);
    const adminReassign = await request
      .patch(`/api/admin/venues/${venueId}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ ownerId: newOwner.id, name: 'Plzeňský Meeple' });
    const nonAdminList = await request.get('/api/admin/venues').set('Authorization', `Bearer ${guest.token}`);

    expect(adminList.status).toBe(200);
    expect(adminList.body.venueProfiles).toEqual(expect.arrayContaining([expect.objectContaining({ id: venueId })]));
    expect(adminReassign.status).toBe(200);
    expect(adminReassign.body.venueProfile).toMatchObject({ name: 'Plzeňský Meeple', ownerId: newOwner.id });
    expect(nonAdminList.status).toBe(403);
  });
});
