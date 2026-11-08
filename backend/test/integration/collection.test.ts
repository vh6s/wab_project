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

    it('GET /api/collection/games/:gameId vrátí výchozí i uložený stav', async () => {
    const user = await createTestUser();
    const game = await createTestGame();
    const auth = { Authorization: `Bearer ${user.token}` };

    const before = await request.get(`/api/collection/games/${game.id}`).set(auth);
    expect(before.status).toBe(200);
    expect(before.body.status.isOwned).toBe(false);

    await request
      .put(`/api/collection/games/${game.id}`)
      .set(auth)
      .send({ isOwned: true, rating: 9 });

    const after = await request.get(`/api/collection/games/${game.id}`).set(auth);
    expect(after.body.status.isOwned).toBe(true);
    expect(after.body.status.rating).toBe(9);
  });

  it('PUT zachová ostatní příznaky při částečné změně', async () => {
    const user = await createTestUser();
    const game = await createTestGame();
    const auth = { Authorization: `Bearer ${user.token}` };

    await request.put(`/api/collection/games/${game.id}`).set(auth).send({ isOwned: true });
    const res = await request
      .put(`/api/collection/games/${game.id}`)
      .set(auth)
      .send({ isFavorite: true });

    expect(res.status).toBe(200);
    expect(res.body.status.isOwned).toBe(true);
    expect(res.body.status.isFavorite).toBe(true);
  });

  it('PUT umožní smazat hodnocení hodnotou null', async () => {
    const user = await createTestUser();
    const game = await createTestGame();
    const auth = { Authorization: `Bearer ${user.token}` };

    await request.put(`/api/collection/games/${game.id}`).set(auth).send({ rating: 7 });
    const res = await request
      .put(`/api/collection/games/${game.id}`)
      .set(auth)
      .send({ rating: null });

    expect(res.status).toBe(200);
    expect(res.body.status.rating).toBeNull();
  });

    it('GET /api/collection?type= filtruje wishlist a vlastněné hry', async () => {
    const user = await createTestUser();
    const owned = await createTestGame();
    const wished = await createTestGame();
    const auth = { Authorization: `Bearer ${user.token}` };

    await request.put(`/api/collection/games/${owned.id}`).set(auth).send({ isOwned: true });
    await request.put(`/api/collection/games/${wished.id}`).set(auth).send({ inWishlist: true });

    const wishlist = await request.get('/api/collection?type=wishlist').set(auth);
    expect(wishlist.body.items).toHaveLength(1);
    expect(wishlist.body.items[0].gameId).toBe(wished.id);

    const all = await request.get('/api/collection').set(auth);
    expect(all.body.summary.totalOwned).toBe(1);
    expect(all.body.summary.totalWishlist).toBe(1);
  });

  it('GET /api/collection?type=favorites vrátí jen oblíbené hry', async () => {
    const user = await createTestUser();
    const favorite = await createTestGame();
    const other = await createTestGame();
    const auth = { Authorization: `Bearer ${user.token}` };

    await request.put(`/api/collection/games/${favorite.id}`).set(auth).send({ isFavorite: true });
    await request.put(`/api/collection/games/${other.id}`).set(auth).send({ isOwned: true });

    const res = await request.get('/api/collection?type=favorites').set(auth);

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].gameId).toBe(favorite.id);
  });
});