import { describe, it, expect } from 'vitest';
import request from '../request.js';
import { createTestUser } from '../helpers.js';

const PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function createListingFor(token: string): Promise<string> {
  const res = await request
    .post('/api/bazaar')
    .set(auth(token))
    .send({ title: 'Catan s fotkou', price: 500 });
  const listingId: string = res.body.listing.id;
  return listingId;
}

function putImage(listingId: string, token: string, imageData: string) {
  return request.put(`/api/bazaar/${listingId}/image`).set(auth(token)).send({ imageData });
}

describe('Bazaar listing photos API', () => {
  it('majitel nahraje fotku a ta je veřejně dostupná', async () => {
    const owner = await createTestUser();
    const listingId = await createListingFor(owner.token);

    const created = await request.get(`/api/bazaar/${listingId}`);
    expect(created.body.listing.hasImage).toBe(false);

    const uploaded = await putImage(listingId, owner.token, PNG_DATA_URL);
    expect(uploaded.status).toBe(200);
    expect(uploaded.body.listing.hasImage).toBe(true);

    const image = await request.get(`/api/bazaar/${listingId}/image`);
    expect(image.status).toBe(200);
    expect(image.headers['content-type']).toContain('image/png');
    expect(Buffer.isBuffer(image.body)).toBe(true);
    expect(image.body.length).toBeGreaterThan(0);
  });

  it('fotku může měnit jen majitel a jen přihlášený', async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const listingId = await createListingFor(owner.token);

    const anonymous = await request.put(`/api/bazaar/${listingId}/image`).send({ imageData: PNG_DATA_URL });
    expect(anonymous.status).toBe(401);

    const forbidden = await putImage(listingId, stranger.token, PNG_DATA_URL);
    expect(forbidden.status).toBe(403);

    const missing = await putImage(crypto.randomUUID(), owner.token, PNG_DATA_URL);
    expect(missing.status).toBe(404);
  });

  it('odmítne nepodporovaný, falešný nebo příliš velký obrázek', async () => {
    const owner = await createTestUser();
    const listingId = await createListingFor(owner.token);

    const html = await putImage(listingId, owner.token, 'data:text/html;base64,PGgxPmhpPC9oMT4=');
    expect(html.status).toBe(400);

    const fake = await putImage(
      listingId,
      owner.token,
      `data:image/png;base64,${Buffer.from('to neni obrazek').toString('base64')}`
    );
    expect(fake.status).toBe(400);

    const tooBig = await putImage(listingId, owner.token, `data:image/png;base64,${'A'.repeat(99000)}`);
    expect(tooBig.status).toBe(413);
  });

  it('smazání fotky vrátí inzerát do původního stavu', async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const listingId = await createListingFor(owner.token);
    await putImage(listingId, owner.token, PNG_DATA_URL);

    const forbidden = await request.delete(`/api/bazaar/${listingId}/image`).set(auth(stranger.token));
    expect(forbidden.status).toBe(403);

    const removed = await request.delete(`/api/bazaar/${listingId}/image`).set(auth(owner.token));
    expect(removed.status).toBe(200);
    expect(removed.body.listing.hasImage).toBe(false);

    const gone = await request.get(`/api/bazaar/${listingId}/image`);
    expect(gone.status).toBe(404);
  });
});