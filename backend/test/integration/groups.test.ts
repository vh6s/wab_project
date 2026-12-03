import { describe, expect, it } from 'vitest';
import { prisma } from '../../src/db.js';
import request from '../request.js';
import { createTestUser } from '../helpers.js';

function createGroup(
  token: string,
  input: { name: string; visibility?: 'PUBLIC' | 'PRIVATE'; passcode?: string }
) {
  return request
    .post('/api/groups')
    .set('Authorization', `Bearer ${token}`)
    .send(input);
}

describe('Game groups API', () => {
  it('lists public and private groups without exposing their passcode hashes', async () => {
    const owner = await createTestUser();
    const publicGroup = await createGroup(owner.token, { name: 'Public group' });
    const privateGroup = await createGroup(owner.token, {
      name: 'Private group',
      visibility: 'PRIVATE',
      passcode: 'group-secret',
    });

    expect(publicGroup.status).toBe(201);
    expect(privateGroup.status).toBe(201);

    const res = await request.get('/api/groups');

    expect(res.status).toBe(200);
    expect(res.body.pagination.total).toBe(2);
    expect(res.body.groups).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: publicGroup.body.group.id,
          name: 'Public group',
          visibility: 'PUBLIC',
          _count: { members: 1 },
        }),
        expect.objectContaining({
          id: privateGroup.body.group.id,
          name: 'Private group',
          visibility: 'PRIVATE',
          _count: { members: 1 },
        }),
      ])
    );
    expect(JSON.stringify(res.body)).not.toContain('passcodeHash');

    const search = await request.get('/api/groups?search=Private');
    expect(search.status).toBe(200);
    expect(search.body.groups).toHaveLength(1);
    expect(search.body.groups[0].id).toBe(privateGroup.body.group.id);

    const page = await request.get('/api/groups?limit=1&offset=0');
    expect(page.status).toBe(200);
    expect(page.body.groups).toHaveLength(1);
    expect(page.body.pagination).toEqual({ total: 2, limit: 1, offset: 0 });
  });

  it('counts only joined members in group listings', async () => {
    const owner = await createTestUser();
    const pendingMember = await createTestUser();
    const created = await createGroup(owner.token, { name: 'Members group' });

    await prisma.groupMember.create({
      data: {
        groupId: created.body.group.id,
        userId: pendingMember.id,
        role: 'MEMBER',
        status: 'PENDING',
      },
    });

    const res = await request.get('/api/groups');

    expect(res.status).toBe(200);
    expect(res.body.groups[0]._count.members).toBe(1);
  });

  it('joins a public group without a passcode', async () => {
    const owner = await createTestUser();
    const member = await createTestUser();
    const created = await createGroup(owner.token, { name: 'Open group' });

    const res = await request
      .post(`/api/groups/${created.body.group.id}/join`)
      .set('Authorization', `Bearer ${member.token}`)
      .send({});

    expect(res.status).toBe(201);
    expect(res.body.membership).toMatchObject({ role: 'MEMBER', status: 'JOINED' });
  });

  it('requires the correct passcode to join a private group', async () => {
    const owner = await createTestUser();
    const member = await createTestUser();
    const created = await createGroup(owner.token, {
      name: 'Locked group',
      visibility: 'PRIVATE',
      passcode: 'correct-secret',
    });
    const auth = { Authorization: `Bearer ${member.token}` };

    const incorrectPasscode = await request
      .post(`/api/groups/${created.body.group.id}/join`)
      .set(auth)
      .send({ passcode: 'incorrect-secret' });
    expect(incorrectPasscode.status).toBe(403);

    const correctPasscode = await request
      .post(`/api/groups/${created.body.group.id}/join`)
      .set(auth)
      .send({ passcode: 'correct-secret' });
    expect(correctPasscode.status).toBe(201);
    expect(correctPasscode.body.membership).toMatchObject({
      role: 'MEMBER',
      status: 'JOINED',
    });
  });

  it('validates group visibility, required private passcodes, and pagination', async () => {
    const owner = await createTestUser();

    const missingPasscode = await createGroup(owner.token, {
      name: 'Private without passcode',
      visibility: 'PRIVATE',
    });
    const shortPasscode = await createGroup(owner.token, {
      name: 'Private short passcode',
      visibility: 'PRIVATE',
      passcode: 'short',
    });
    const invalidPagination = await request.get('/api/groups?limit=0');

    expect(missingPasscode.status).toBe(400);
    expect(shortPasscode.status).toBe(400);
    expect(invalidPagination.status).toBe(400);
  });
});
