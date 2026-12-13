import { describe, it, expect } from 'vitest';
import request from '../request.js';
import { createTestUser } from '../helpers.js';

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function createListingFor(token: string): Promise<string> {
  const res = await request
    .post('/api/bazaar')
    .set(auth(token))
    .send({ title: 'Catan k prodeji', price: 500 });
  const listingId: string = res.body.listing.id;
  return listingId;
}

function writeMessage(listingId: string, token: string, body: Record<string, unknown>) {
  return request.post(`/api/bazaar/${listingId}/messages`).set(auth(token)).send(body);
}

describe('Bazaar messages API', () => {
  it('vyžaduje přihlášení', async () => {
    const listingId = crypto.randomUUID();

    const read = await request.get(`/api/bazaar/${listingId}/messages`);
    const write = await request.post(`/api/bazaar/${listingId}/messages`).send({ content: 'Ahoj' });

    expect(read.status).toBe(401);
    expect(write.status).toBe(401);
  });

  it('zájemce napíše prodejci a vidí svou konverzaci', async () => {
    const seller = await createTestUser();
    const buyer = await createTestUser();
    const listingId = await createListingFor(seller.token);

    const sent = await writeMessage(listingId, buyer.token, { content: 'Je hra ještě k dispozici?' });
    expect(sent.status).toBe(201);
    expect(sent.body.message.content).toBe('Je hra ještě k dispozici?');
    expect(sent.body.message.sender.username).toBe(buyer.username);

    const list = await request.get(`/api/bazaar/${listingId}/messages`).set(auth(buyer.token));
    expect(list.status).toBe(200);
    expect(list.body.items).toHaveLength(1);
  });

  it('vrátí 400 u prázdné zprávy a 404 u neexistujícího inzerátu', async () => {
    const seller = await createTestUser();
    const buyer = await createTestUser();
    const listingId = await createListingFor(seller.token);

    const empty = await writeMessage(listingId, buyer.token, { content: '   ' });
    expect(empty.status).toBe(400);

    const missing = await writeMessage(crypto.randomUUID(), buyer.token, { content: 'Ahoj' });
    expect(missing.status).toBe(404);
  });

  it('prodejce odpoví konkrétnímu zájemci a ostatní konverzaci nevidí', async () => {
    const seller = await createTestUser();
    const buyer = await createTestUser();
    const stranger = await createTestUser();
    const listingId = await createListingFor(seller.token);

    await writeMessage(listingId, buyer.token, { content: 'Dobrý den, mám zájem.' });
    const reply = await writeMessage(listingId, seller.token, {
      content: 'Dobrý den, předání osobně v Brně.',
      buyerId: buyer.id,
    });
    expect(reply.status).toBe(201);

    const sellerView = await request
      .get(`/api/bazaar/${listingId}/messages?buyerId=${buyer.id}`)
      .set(auth(seller.token));
    expect(sellerView.status).toBe(200);
    expect(sellerView.body.items.map((item: { content: string }) => item.content)).toEqual([
      'Dobrý den, mám zájem.',
      'Dobrý den, předání osobně v Brně.',
    ]);

    const strangerView = await request.get(`/api/bazaar/${listingId}/messages`).set(auth(stranger.token));
    expect(strangerView.status).toBe(200);
    expect(strangerView.body.items).toEqual([]);
  });

  it('prodejce musí zvolit zájemce a nemůže konverzaci sám začít', async () => {
    const seller = await createTestUser();
    const buyer = await createTestUser();
    const listingId = await createListingFor(seller.token);

    const withoutBuyer = await request.get(`/api/bazaar/${listingId}/messages`).set(auth(seller.token));
    expect(withoutBuyer.status).toBe(400);

    const firstMove = await writeMessage(listingId, seller.token, {
      content: 'Dobrý den, nabízím slevu.',
      buyerId: buyer.id,
    });
    expect(firstMove.status).toBe(404);
  });

  it('GET /conversations ukáže prodejci všechny zájemce, ostatním vrátí 403', async () => {
    const seller = await createTestUser();
    const buyerA = await createTestUser();
    const buyerB = await createTestUser();
    const listingId = await createListingFor(seller.token);

    await writeMessage(listingId, buyerA.token, { content: 'Zpráva od A' });
    await writeMessage(listingId, buyerB.token, { content: 'Zpráva od B' });

    const asSeller = await request.get(`/api/bazaar/${listingId}/conversations`).set(auth(seller.token));
    expect(asSeller.status).toBe(200);
    expect(asSeller.body.items).toHaveLength(2);
    expect(asSeller.body.items[0].lastMessage.content).toBe('Zpráva od B');

    const asBuyer = await request.get(`/api/bazaar/${listingId}/conversations`).set(auth(buyerA.token));
    expect(asBuyer.status).toBe(403);
  });
});