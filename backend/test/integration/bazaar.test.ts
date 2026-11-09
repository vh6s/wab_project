import { describe, it, expect } from 'vitest';
import request from '../request.js';
import { createTestUser, createTestGame } from '../helpers.js';

const validListing = {
  title: 'Catan v perfektním stavu',
  price: 600,
  city: 'Brno',
  condition: 'LIKE_NEW',
};

function postListing(token: string, overrides: Record<string, unknown> = {}) {
  return request
    .post('/api/bazaar')
    .set('Authorization', `Bearer ${token}`)
    .send({ ...validListing, ...overrides });
}

describe('Bazaar API', () => {
  it('POST /api/bazaar vrátí 401 bez přihlášení', async () => {
    const res = await request.post('/api/bazaar').send(validListing);
    expect(res.status).toBe(401);
  });

  it('POST /api/bazaar vytvoří aktivní inzerát a neprozradí e-mail prodejce', async () => {
    const seller = await createTestUser();
    const res = await postListing(seller.token);

    expect(res.status).toBe(201);
    expect(res.body.listing.status).toBe('ACTIVE');
    expect(res.body.listing.price).toBe(600);
    expect(res.body.listing.seller.username).toBe(seller.username);
    expect(res.body.listing.seller.email).toBeUndefined();
  });

  it('POST /api/bazaar přiřadí inzerát ke hře z katalogu', async () => {
    const seller = await createTestUser();
    const game = await createTestGame();
    const res = await postListing(seller.token, { gameId: game.id });

    expect(res.status).toBe(201);
    expect(res.body.listing.game.id).toBe(game.id);
  });

  it('POST /api/bazaar vrátí 400 při krátkém názvu nebo záporné ceně', async () => {
    const seller = await createTestUser();

    const shortTitle = await postListing(seller.token, { title: 'ab' });
    const negativePrice = await postListing(seller.token, { price: -5 });

    expect(shortTitle.status).toBe(400);
    expect(negativePrice.status).toBe(400);
  });

  it('POST /api/bazaar vrátí 404, když hra z katalogu neexistuje', async () => {
    const seller = await createTestUser();
    const res = await postListing(seller.token, { gameId: crypto.randomUUID() });

    expect(res.status).toBe(404);
  });
});