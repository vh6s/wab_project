import { describe, expect, it } from 'vitest';
import request from '../request.js';
import { createTestGame, createTestUser } from '../helpers.js';

describe('Venue profiles API', () => {
  it('allows only administrators to create an unpublished venue and assign its owner', async () => {
    const admin = await createTestUser({ role: 'ADMIN' });
    const owner = await createTestUser();
    const user = await createTestUser();

    const forbidden = await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ name: 'Meeple Corner', ownerId: owner.id });

    const created = await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Meeple Corner', ownerId: owner.id });

    expect(forbidden.status).toBe(403);
    expect(created.status).toBe(201);
    expect(created.body.venueProfile).toMatchObject({
      name: 'Meeple Corner',
      ownerId: owner.id,
      status: 'SETUP_REQUIRED',
    });
  });

  it('lets the assigned owner complete and publish the profile with available games', async () => {
    const admin = await createTestUser({ role: 'ADMIN' });
    const owner = await createTestUser();
    const game = await createTestGame({ title: 'Venue Catalog Game' });
    const created = await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Meeple Corner', ownerId: owner.id });
    const venueId = created.body.venueProfile.id as string;

    const updated = await request
      .patch(`/api/venues/${venueId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        description: 'A welcoming board game cafe.',
        address: '12 Game Street',
        city: 'Brno',
        games: [{ gameId: game.id, availableToPlay: true, availableToRent: false }],
      });

    const published = await request
      .post(`/api/venues/${venueId}/publish`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});

    expect(updated.status).toBe(200);
    expect(updated.body.venueProfile.games).toEqual([
      expect.objectContaining({
        gameId: game.id,
        availableToPlay: true,
        availableToRent: false,
      }),
    ]);
    expect(published.status).toBe(200);
    expect(published.body.venueProfile.status).toBe('PUBLISHED');

    const listing = await request.get('/api/venues');
    const details = await request.get(`/api/venues/${venueId}`);
    expect(listing.status).toBe(200);
    expect(listing.body.venueProfiles).toEqual([
      expect.objectContaining({
        id: venueId,
        name: 'Meeple Corner',
        city: 'Brno',
        games: [expect.objectContaining({ gameId: game.id })],
      }),
    ]);
    expect(details.status).toBe(200);
    expect(details.body.venueProfile).toMatchObject({
      id: venueId,
      address: '12 Game Street',
      city: 'Brno',
    });
    expect(details.body.venueProfile.ownerId).toBeUndefined();

    const invalidPublishedUpdate = await request
      .patch(`/api/venues/${venueId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ games: [] });
    expect(invalidPublishedUpdate.status).toBe(409);
  });

  it('keeps incomplete profiles private and rejects publishing without required details and games', async () => {
    const admin = await createTestUser({ role: 'ADMIN' });
    const owner = await createTestUser();
    const created = await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Draft Venue', ownerId: owner.id });
    const venueId = created.body.venueProfile.id as string;

    const published = await request
      .post(`/api/venues/${venueId}/publish`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({});
    const listing = await request.get('/api/venues');
    const details = await request.get(`/api/venues/${venueId}`);

    expect(published.status).toBe(409);
    expect(listing.status).toBe(200);
    expect(listing.body.venueProfiles).toEqual([]);
    expect(details.status).toBe(404);
  });

  it('prevents another user from editing the venue or reading its private setup', async () => {
    const admin = await createTestUser({ role: 'ADMIN' });
    const owner = await createTestUser();
    const otherUser = await createTestUser();
    const created = await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Private Venue', ownerId: owner.id });
    const venueId = created.body.venueProfile.id as string;

    const edit = await request
      .patch(`/api/venues/${venueId}`)
      .set('Authorization', `Bearer ${otherUser.token}`)
      .send({ city: 'Prague' });
    const mine = await request
      .get('/api/venues/mine')
      .set('Authorization', `Bearer ${otherUser.token}`);

    expect(edit.status).toBe(403);
    expect(mine.status).toBe(200);
    expect(mine.body.venueProfiles).toEqual([]);
  });

  it('validates owner assignment and game availability input', async () => {
    const admin = await createTestUser({ role: 'ADMIN' });
    const owner = await createTestUser();
    const createdWithMissingOwner = await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'No Owner Venue', ownerId: '00000000-0000-4000-8000-000000000001' });
    const created = await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Available Games Venue', ownerId: owner.id });
    const invalidGameSelection = await request
      .patch(`/api/venues/${created.body.venueProfile.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        games: [
          {
            gameId: '00000000-0000-4000-8000-000000000002',
            availableToPlay: false,
            availableToRent: false,
          },
        ],
      });

    expect(createdWithMissingOwner.status).toBe(404);
    expect(invalidGameSelection.status).toBe(400);

    const missingGame = await request
      .patch(`/api/venues/${created.body.venueProfile.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        games: [
          {
            gameId: '00000000-0000-4000-8000-000000000003',
            availableToPlay: true,
            availableToRent: false,
          },
        ],
      });
    expect(missingGame.status).toBe(400);
  });

  it('requires authentication to access the owner setup list', async () => {
    const response = await request.get('/api/venues/mine');
    expect(response.status).toBe(401);
  });

  it('lets the owner invite an existing user, and only that user can accept', async () => {
    const admin = await createTestUser({ role: 'ADMIN' });
    const owner = await createTestUser();
    const employee = await createTestUser({ email: 'employee@deskoverz.test' });
    const otherUser = await createTestUser();
    const created = await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Team Venue', ownerId: owner.id });
    const venueId = created.body.venueProfile.id as string;

    const invited = await request
      .post(`/api/venues/${venueId}/employees/invitations`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: employee.email.toUpperCase() });
    expect(invited.status).toBe(201);
    expect(invited.body.employee).toMatchObject({
      status: 'INVITED',
      user: { id: employee.id, email: employee.email },
    });

    const wrongAccountAccept = await request
      .post(`/api/venues/invitations/${venueId}/accept`)
      .set('Authorization', `Bearer ${otherUser.token}`)
      .send({});
    expect(wrongAccountAccept.status).toBe(404);

    const pending = await request
      .get('/api/venues/invitations/mine')
      .set('Authorization', `Bearer ${employee.token}`);
    expect(pending.status).toBe(200);
    expect(pending.body.invitations).toEqual([
      expect.objectContaining({
        venueProfile: { id: venueId, name: 'Team Venue' },
      }),
    ]);

    const accepted = await request
      .post(`/api/venues/invitations/${venueId}/accept`)
      .set('Authorization', `Bearer ${employee.token}`)
      .send({});
    expect(accepted.status).toBe(200);
    expect(accepted.body.employee).toMatchObject({
      status: 'ACTIVE',
      user: { id: employee.id },
    });

    const employees = await request
      .get(`/api/venues/${venueId}/employees`)
      .set('Authorization', `Bearer ${owner.token}`);
    const memberships = await request
      .get('/api/venues/employees/mine')
      .set('Authorization', `Bearer ${employee.token}`);
    expect(employees.status).toBe(200);
    expect(employees.body.employees).toEqual([
      expect.objectContaining({
        status: 'ACTIVE',
        user: expect.objectContaining({ id: employee.id }),
      }),
    ]);
    expect(memberships.body.memberships).toEqual([
      expect.objectContaining({ venueProfile: { id: venueId, name: 'Team Venue' } }),
    ]);
    expect(employee.role).toBe('USER');
  });

  it('allows the owner to remove an employee and cancel a pending invitation', async () => {
    const admin = await createTestUser({ role: 'ADMIN' });
    const owner = await createTestUser();
    const employee = await createTestUser();
    const invitee = await createTestUser();
    const created = await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Staff Venue', ownerId: owner.id });
    const venueId = created.body.venueProfile.id as string;

    await request
      .post(`/api/venues/${venueId}/employees/invitations`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: employee.email });
    await request
      .post(`/api/venues/invitations/${venueId}/accept`)
      .set('Authorization', `Bearer ${employee.token}`)
      .send({});
    await request
      .post(`/api/venues/${venueId}/employees/invitations`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: invitee.email });

    const removed = await request
      .delete(`/api/venues/${venueId}/employees/${employee.id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    const cancelled = await request
      .delete(`/api/venues/${venueId}/employees/${invitee.id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    const activeList = await request
      .get('/api/venues/employees/mine')
      .set('Authorization', `Bearer ${employee.token}`);
    const invitationList = await request
      .get('/api/venues/invitations/mine')
      .set('Authorization', `Bearer ${invitee.token}`);

    expect(removed.status).toBe(204);
    expect(cancelled.status).toBe(204);
    expect(activeList.body.memberships).toEqual([]);
    expect(invitationList.body.invitations).toEqual([]);
  });

  it('restricts team management to the venue owner and rejects invalid or duplicate invitations', async () => {
    const admin = await createTestUser({ role: 'ADMIN' });
    const owner = await createTestUser();
    const otherUser = await createTestUser();
    const employee = await createTestUser({ email: 'invitee@deskoverz.test' });
    const created = await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Owner Only Venue', ownerId: owner.id });
    const venueId = created.body.venueProfile.id as string;

    const forbiddenInvite = await request
      .post(`/api/venues/${venueId}/employees/invitations`)
      .set('Authorization', `Bearer ${otherUser.token}`)
      .send({ email: employee.email });
    const missingAccount = await request
      .post(`/api/venues/${venueId}/employees/invitations`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: 'missing@deskoverz.test' });
    const invalidEmail = await request
      .post(`/api/venues/${venueId}/employees/invitations`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: 'not-an-email' });
    const invited = await request
      .post(`/api/venues/${venueId}/employees/invitations`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: employee.email });
    const forbiddenList = await request
      .get(`/api/venues/${venueId}/employees`)
      .set('Authorization', `Bearer ${otherUser.token}`);
    const forbiddenRemoval = await request
      .delete(`/api/venues/${venueId}/employees/${employee.id}`)
      .set('Authorization', `Bearer ${otherUser.token}`);
    const duplicate = await request
      .post(`/api/venues/${venueId}/employees/invitations`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: employee.email });

    expect(forbiddenInvite.status).toBe(403);
    expect(missingAccount.status).toBe(404);
    expect(invalidEmail.status).toBe(400);
    expect(invited.status).toBe(201);
    expect(forbiddenList.status).toBe(403);
    expect(forbiddenRemoval.status).toBe(403);
    expect(duplicate.status).toBe(409);
  });

  it('rejects invitations to the owner or a suspended user and requires authentication', async () => {
    const admin = await createTestUser({ role: 'ADMIN' });
    const owner = await createTestUser();
    const suspended = await createTestUser({ isBanned: true });
    const created = await request
      .post('/api/admin/venues')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Protected Venue', ownerId: owner.id });
    const venueId = created.body.venueProfile.id as string;

    const selfInvite = await request
      .post(`/api/venues/${venueId}/employees/invitations`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: owner.email });
    const suspendedInvite = await request
      .post(`/api/venues/${venueId}/employees/invitations`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: suspended.email });
    const anonymousList = await request.get('/api/venues/invitations/mine');

    expect(selfInvite.status).toBe(409);
    expect(suspendedInvite.status).toBe(409);
    expect(anonymousList.status).toBe(401);
  });
});
