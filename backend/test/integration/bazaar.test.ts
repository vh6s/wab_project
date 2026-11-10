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

    it('GET /api/bazaar je veřejný a skrývá prodané inzeráty', async () => {
    const seller = await createTestUser();
    const auth = { Authorization: `Bearer ${seller.token}` };

    const sold = await postListing(seller.token, { title: 'Prodaná hra' });
    await postListing(seller.token, { title: 'Hra k prodeji' });
    await request.patch(`/api/bazaar/${sold.body.listing.id}`).set(auth).send({ status: 'SOLD' });

    const res = await request.get('/api/bazaar');

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].title).toBe('Hra k prodeji');
  });

  it('GET /api/bazaar filtruje podle města, ceny, stavu a textu', async () => {
    const seller = await createTestUser();
    await postListing(seller.token, { title: 'Carcassonne', price: 300, city: 'Brno', condition: 'GOOD' });
    await postListing(seller.token, { title: 'Dixit', price: 900, city: 'Praha', condition: 'NEW' });

    const byCity = await request.get('/api/bazaar?city=brno');
    expect(byCity.body.items).toHaveLength(1);
    expect(byCity.body.items[0].title).toBe('Carcassonne');

    const byMinPrice = await request.get('/api/bazaar?minPrice=500');
    expect(byMinPrice.body.items.map((item: { title: string }) => item.title)).toEqual(['Dixit']);

    const byMaxPrice = await request.get('/api/bazaar?maxPrice=500');
    expect(byMaxPrice.body.items.map((item: { title: string }) => item.title)).toEqual(['Carcassonne']);

    const byCondition = await request.get('/api/bazaar?condition=NEW');
    expect(byCondition.body.items).toHaveLength(1);

    const bySearch = await request.get('/api/bazaar?search=dix');
    expect(bySearch.body.items[0].title).toBe('Dixit');
  });

  it('GET /api/bazaar stránkuje a vrací 400 při neplatném limitu', async () => {
    const seller = await createTestUser();
    for (let i = 0; i < 3; i += 1) {
      await postListing(seller.token, { title: `Inzerát číslo ${i}` });
    }

    const page = await request.get('/api/bazaar?limit=2&offset=0');
    expect(page.status).toBe(200);
    expect(page.body.items).toHaveLength(2);
    expect(page.body.pagination).toEqual({ total: 3, limit: 2, offset: 0 });

    const invalid = await request.get('/api/bazaar?limit=0');
    expect(invalid.status).toBe(400);
  });

  it('GET /api/bazaar/:id vrátí detail, nebo 404', async () => {
    const seller = await createTestUser();
    const created = await postListing(seller.token);

    const ok = await request.get(`/api/bazaar/${created.body.listing.id}`);
    expect(ok.status).toBe(200);
    expect(ok.body.listing.title).toBe(validListing.title);

    const missing = await request.get(`/api/bazaar/${crypto.randomUUID()}`);
    expect(missing.status).toBe(404);
  });

  it('GET /api/bazaar/my vrátí jen moje inzeráty a vyžaduje přihlášení', async () => {
    const alice = await createTestUser();
    const bob = await createTestUser();
    await postListing(alice.token, { title: 'Aliciin inzerát' });
    await postListing(bob.token, { title: 'Bobův inzerát' });

    const anonymous = await request.get('/api/bazaar/my');
    expect(anonymous.status).toBe(401);

    const mine = await request.get('/api/bazaar/my').set('Authorization', `Bearer ${alice.token}`);
    expect(mine.status).toBe(200);
    expect(mine.body.items).toHaveLength(1);
    expect(mine.body.items[0].title).toBe('Aliciin inzerát');
  });

    it('PATCH /api/bazaar/:id upraví vlastní inzerát, cizí odmítne', async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const created = await postListing(owner.token);
    const url = `/api/bazaar/${created.body.listing.id}`;

    const ok = await request
      .patch(url)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ price: 450 });
    expect(ok.status).toBe(200);
    expect(ok.body.listing.price).toBe(450);
    expect(ok.body.listing.title).toBe(validListing.title);

    const forbidden = await request
      .patch(url)
      .set('Authorization', `Bearer ${stranger.token}`)
      .send({ price: 1 });
    expect(forbidden.status).toBe(403);
  });

  it('PATCH /api/bazaar/:id vrátí 404 u neexistujícího inzerátu a 401 bez přihlášení', async () => {
    const owner = await createTestUser();
    const id = crypto.randomUUID();

    const missing = await request
      .patch(`/api/bazaar/${id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ price: 100 });
    expect(missing.status).toBe(404);

    const anonymous = await request.patch(`/api/bazaar/${id}`).send({ price: 100 });
    expect(anonymous.status).toBe(401);
  });

  it('DELETE /api/bazaar/:id smaže autor nebo admin, cizí hráč ne', async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const admin = await createTestUser({ role: 'ADMIN' });

    const first = await postListing(owner.token);
    const second = await postListing(owner.token, { title: 'Druhý inzerát' });

    const forbidden = await request
      .delete(`/api/bazaar/${first.body.listing.id}`)
      .set('Authorization', `Bearer ${stranger.token}`);
    expect(forbidden.status).toBe(403);

    const byOwner = await request
      .delete(`/api/bazaar/${first.body.listing.id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(byOwner.status).toBe(204);

    const byAdmin = await request
      .delete(`/api/bazaar/${second.body.listing.id}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(byAdmin.status).toBe(204);

    const gone = await request.get(`/api/bazaar/${first.body.listing.id}`);
    expect(gone.status).toBe(404);
  });

    it('GET /api/bazaar/alerts vrátí inzeráty her z wishlistu ostatních prodejců', async () => {
    const seller = await createTestUser();
    const buyer = await createTestUser();
    const wantedGame = await createTestGame();
    const otherGame = await createTestGame();

    await request
      .put(`/api/collection/games/${wantedGame.id}`)
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ inWishlist: true });

    await postListing(seller.token, { title: 'Hledaná hra', gameId: wantedGame.id });
    await postListing(seller.token, { title: 'Jiná hra', gameId: otherGame.id });

    const res = await request.get('/api/bazaar/alerts').set('Authorization', `Bearer ${buyer.token}`);
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].title).toBe('Hledaná hra');

    const own = await request.get('/api/bazaar/alerts').set('Authorization', `Bearer ${seller.token}`);
    expect(own.body.items).toEqual([]);
  });
});