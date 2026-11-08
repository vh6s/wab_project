import { describe, it, expect } from 'vitest';
import request from '../request.js';
import { createTestUser, createTestGame } from '../helpers.js';

describe('Collection API', () => {
  it('GET /api/collection vrátí 401 bez přihlášení', async () => {
    const res = await request.get('/api/collection');
    expect(res.status).toBe(401);
  });

  it('GET /api/collection vrátí prázdnou sbírku nového uživatele', async () => {
    const user = await createTestUser();
    const res = await request
      .get('/api/collection')
      .set('Authorization', `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
    expect(res.body.summary.totalOwned).toBe(0);
    expect(res.body.summary.totalWishlist).toBe(0);
  });

  it('PUT /api/collection/games/:gameId přidá hru na wishlist', async () => {
    const user = await createTestUser();
    const game = await createTestGame();

    const res = await request
      .put(`/api/collection/games/${game.id}`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ inWishlist: true });

    expect(res.status).toBe(200);
    expect(res.body.status.inWishlist).toBe(true);
    expect(res.body.status.isOwned).toBe(false);
  });

    it('PUT vrátí 400, když je hodnocení mimo rozsah 1 až 10', async () => {
    const user = await createTestUser();
    const game = await createTestGame();

    const res = await request
      .put(`/api/collection/games/${game.id}`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ rating: 11 });

    expect(res.status).toBe(400);
  });

  it('PUT vrátí 400, když jsou poznámky delší než 1000 znaků', async () => {
    const user = await createTestUser();
    const game = await createTestGame();

    const res = await request
      .put(`/api/collection/games/${game.id}`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ notes: 'a'.repeat(1001) });

    expect(res.status).toBe(400);
  });

  it('PUT vrátí 404, když hra neexistuje', async () => {
    const user = await createTestUser();

    const res = await request
      .put(`/api/collection/games/${crypto.randomUUID()}`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ isOwned: true });

    expect(res.status).toBe(404);
  });
});