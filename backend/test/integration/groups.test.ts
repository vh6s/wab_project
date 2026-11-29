import { describe, it, expect } from 'vitest';
import request from '../request.js';
import { createTestUser } from '../helpers.js';

function postGroup(token: string, body: Record<string, unknown>) {
  return request
    .post('/api/groups')
    .set('Authorization', `Bearer ${token}`)
    .send(body);
}

describe('Groups API – veřejný seznam skupin (GET /api/groups)', () => {
  it('GET /api/groups je veřejný a vrátí 200 s výchozím stránkováním', async () => {
    const res = await request.get('/api/groups');

    expect(res.status).toBe(200);
    expect(res.body.groups).toEqual([]);
    expect(res.body.pagination).toEqual({ total: 0, limit: 20, offset: 0 });
  });

  it('GET /api/groups vrací jen veřejné skupiny', async () => {
    const owner = await createTestUser();
    await postGroup(owner.token, { name: 'Veřejní deskovkáři' });
    await postGroup(owner.token, {
      name: 'Tajný klub',
      visibility: 'PRIVATE',
      passcode: 'tajneheslo',
    });

    const res = await request.get('/api/groups');

    expect(res.status).toBe(200);
    expect(res.body.groups).toHaveLength(1);
    expect(res.body.groups[0].name).toBe('Veřejní deskovkáři');
    expect(res.body.pagination.total).toBe(1);
  });

  it('GET /api/groups filtruje podle parametru search', async () => {
    const owner = await createTestUser();
    await postGroup(owner.token, { name: 'Brněnští strategové' });
    await postGroup(owner.token, { name: 'Pražské párty hry' });

    const res = await request.get('/api/groups').query({ search: 'brněn' });

    expect(res.status).toBe(200);
    expect(res.body.groups).toHaveLength(1);
    expect(res.body.groups[0].name).toBe('Brněnští strategové');
  });

  it('GET /api/groups respektuje limit a offset z query stringu', async () => {
    const owner = await createTestUser();
    for (const name of ['Skupina A', 'Skupina B', 'Skupina C']) {
      await postGroup(owner.token, { name });
    }

    const res = await request.get('/api/groups').query({ limit: 2, offset: 1 });

    expect(res.status).toBe(200);
    expect(res.body.groups).toHaveLength(2);
    expect(res.body.pagination).toEqual({ total: 3, limit: 2, offset: 1 });
  });

  it('GET /api/groups vrátí 400 (ne 500) při nevalidním stránkování', async () => {
    const notANumber = await request.get('/api/groups').query({ limit: 'abc' });
    const tooLarge = await request.get('/api/groups').query({ limit: 101 });
    const negativeOffset = await request.get('/api/groups').query({ offset: -1 });

    expect(notANumber.status).toBe(400);
    expect(tooLarge.status).toBe(400);
    expect(negativeOffset.status).toBe(400);
    expect(notANumber.body.details[0].field).toBe('limit');
  });
});
