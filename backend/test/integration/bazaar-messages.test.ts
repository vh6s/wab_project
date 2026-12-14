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

    it('GET /messages/unread vyžaduje přihlášení', async () => {
    const res = await request.get('/api/bazaar/messages/unread');
    expect(res.status).toBe(401);
  });

  it('otevření konverzace označí zprávy druhé strany jako přečtené', async () => {
    const seller = await createTestUser();
    const buyer = await createTestUser();
    const listingId = await createListingFor(seller.token);

    await writeMessage(listingId, buyer.token, { content: 'Mám zájem.' });

    const before = await request.get('/api/bazaar/messages/unread').set(auth(seller.token));
    expect(before.status).toBe(200);
    expect(before.body.total).toBe(1);
    expect(before.body.items).toHaveLength(1);
    expect(before.body.items[0].role).toBe('seller');
    expect(before.body.items[0].unreadCount).toBe(1);
    expect(before.body.items[0].listing.id).toBe(listingId);
    expect(before.body.items[0].buyer.id).toBe(buyer.id);
    expect(before.body.items[0].sender.id).toBe(buyer.id);

    const ownMessages = await request.get('/api/bazaar/messages/unread').set(auth(buyer.token));
    expect(ownMessages.body.total).toBe(0);

    await request
      .get(`/api/bazaar/${listingId}/messages?buyerId=${buyer.id}`)
      .set(auth(seller.token));

    const after = await request.get('/api/bazaar/messages/unread').set(auth(seller.token));
    expect(after.body.total).toBe(0);
    expect(after.body.items).toEqual([]);
  });

  it('zájemce vidí nepřečtenou odpověď prodejce a po otevření konverzace zmizí', async () => {
    const seller = await createTestUser();
    const buyer = await createTestUser();
    const listingId = await createListingFor(seller.token);

    await writeMessage(listingId, buyer.token, { content: 'Dobrý den' });
    await writeMessage(listingId, seller.token, { content: 'Dobrý den, ano.', buyerId: buyer.id });

    const unread = await request.get('/api/bazaar/messages/unread').set(auth(buyer.token));
    expect(unread.body.total).toBe(1);
    expect(unread.body.items[0].role).toBe('buyer');
    expect(unread.body.items[0].sender.id).toBe(seller.id);

    await request.get(`/api/bazaar/${listingId}/messages`).set(auth(buyer.token));

    const after = await request.get('/api/bazaar/messages/unread').set(auth(buyer.token));
    expect(after.body.total).toBe(0);
  });

  it('na prodaný inzerát nelze založit novou konverzaci, existující pokračuje', async () => {
    const seller = await createTestUser();
    const oldBuyer = await createTestUser();
    const newBuyer = await createTestUser();
    const listingId = await createListingFor(seller.token);

    await writeMessage(listingId, oldBuyer.token, { content: 'Mám zájem.' });
    await request.patch(`/api/bazaar/${listingId}`).set(auth(seller.token)).send({ status: 'SOLD' });

    const blocked = await writeMessage(listingId, newBuyer.token, { content: 'Je ještě volná?' });
    expect(blocked.status).toBe(409);

    const continued = await writeMessage(listingId, oldBuyer.token, { content: 'Domluvíme předání?' });
    expect(continued.status).toBe(201);

    const reply = await writeMessage(listingId, seller.token, {
      content: 'Jasně, v pátek.',
      buyerId: oldBuyer.id,
    });
    expect(reply.status).toBe(201);
  });

  it('GET /conversations vrací počet nepřečtených zpráv a po otevření vlákna ho vynuluje', async () => {
    const seller = await createTestUser();
    const buyerA = await createTestUser();
    const buyerB = await createTestUser();
    const listingId = await createListingFor(seller.token);

    await writeMessage(listingId, buyerA.token, { content: 'A: první' });
    await writeMessage(listingId, buyerA.token, { content: 'A: druhá' });
    await writeMessage(listingId, buyerB.token, { content: 'B: první' });

    async function loadUnreadByBuyer(): Promise<Map<string, number>> {
      const res = await request.get(`/api/bazaar/${listingId}/conversations`).set(auth(seller.token));
      expect(res.status).toBe(200);
      return new Map(
        res.body.items.map(
          (item: { buyer: { id: string }; unreadCount: number }): [string, number] => [
            item.buyer.id,
            item.unreadCount,
          ]
        )
      );
    }

    const before = await loadUnreadByBuyer();
    expect(before.get(buyerA.id)).toBe(2);
    expect(before.get(buyerB.id)).toBe(1);

    await request
      .get(`/api/bazaar/${listingId}/messages?buyerId=${buyerA.id}`)
      .set(auth(seller.token));

    const after = await loadUnreadByBuyer();
    expect(after.get(buyerA.id)).toBe(0);
    expect(after.get(buyerB.id)).toBe(1);
  });

  it('GET /chat-summary vrátí počty pro zájemce i prodejce a sám nic nepřečte', async () => {
    const seller = await createTestUser();
    const buyer = await createTestUser();
    const listingId = await createListingFor(seller.token);
    const summaryUrl = `/api/bazaar/${listingId}/chat-summary`;

    const anonymous = await request.get(summaryUrl);
    expect(anonymous.status).toBe(401);

    const missing = await request
      .get(`/api/bazaar/${crypto.randomUUID()}/chat-summary`)
      .set(auth(buyer.token));
    expect(missing.status).toBe(404);

    const empty = await request.get(summaryUrl).set(auth(buyer.token));
    expect(empty.status).toBe(200);
    expect(empty.body).toEqual({ role: 'buyer', unreadCount: 0, hasThread: false, conversationCount: 0 });

    await writeMessage(listingId, buyer.token, { content: 'Dobrý den' });

    const sellerSummary = await request.get(summaryUrl).set(auth(seller.token));
    expect(sellerSummary.body).toEqual({
      role: 'seller',
      unreadCount: 1,
      hasThread: true,
      conversationCount: 1,
    });

    const again = await request.get(summaryUrl).set(auth(seller.token));
    expect(again.body.unreadCount).toBe(1);

    await writeMessage(listingId, seller.token, { content: 'Dobrý den, ano.', buyerId: buyer.id });

    const buyerSummary = await request.get(summaryUrl).set(auth(buyer.token));
    expect(buyerSummary.body).toEqual({
      role: 'buyer',
      unreadCount: 1,
      hasThread: true,
      conversationCount: 1,
    });
  });
});