import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import type { SendBazaarMessageInput } from '../schemas/bazaar.schema.js';
import { createNotification } from './notifications.service.js';

const personSelect = { id: true, username: true, avatarUrl: true } satisfies Prisma.UserSelect;

const messageInclude = {
  sender: { select: personSelect },
} satisfies Prisma.BazaarMessageInclude;

type MessageWithSender = Prisma.BazaarMessageGetPayload<{ include: typeof messageInclude }>;

export type MessageResult<T> =
  | { ok: true; value: T }
  | { ok: false; status: 400 | 403 | 404; error: string };

export interface ConversationSummary {
  buyer: { id: string; username: string; avatarUrl: string | null };
  lastMessage: { content: string; createdAt: Date };
}

interface ThreadContext {
  buyerId: string;
  sellerId: string;
  listingTitle: string;
  isSeller: boolean;
}

const LISTING_NOT_FOUND = { ok: false, status: 404, error: 'Listing not found.' } as const;

async function findListingHeader(
  listingId: string
): Promise<{ sellerId: string; title: string } | null> {
  return prisma.bazaarListing.findUnique({
    where: { id: listingId },
    select: { sellerId: true, title: true },
  });
}

/**
 * A thread is identified by the listing and the buyer. A buyer always writes in his own
 * thread, the seller has to name the buyer he is answering to.
 */
async function resolveThread(
  listingId: string,
  userId: string,
  requestedBuyerId: string | undefined
): Promise<MessageResult<ThreadContext>> {
  const listing = await findListingHeader(listingId);
  if (listing === null) {
    return LISTING_NOT_FOUND;
  }

  if (listing.sellerId !== userId) {
    return {
      ok: true,
      value: {
        buyerId: userId,
        sellerId: listing.sellerId,
        listingTitle: listing.title,
        isSeller: false,
      },
    };
  }

  if (!requestedBuyerId || requestedBuyerId === userId) {
    return { ok: false, status: 400, error: 'A buyer must be selected.' };
  }

  return {
    ok: true,
    value: {
      buyerId: requestedBuyerId,
      sellerId: listing.sellerId,
      listingTitle: listing.title,
      isSeller: true,
    },
  };
}

export async function listMessages(
  listingId: string,
  userId: string,
  requestedBuyerId: string | undefined
): Promise<MessageResult<MessageWithSender[]>> {
  const thread = await resolveThread(listingId, userId, requestedBuyerId);
  if (!thread.ok) {
    return thread;
  }

  const messages = await prisma.bazaarMessage.findMany({
    where: { listingId, buyerId: thread.value.buyerId },
    include: messageInclude,
    orderBy: { createdAt: 'asc' },
    take: 200,
  });

  return { ok: true, value: messages };
}

export async function sendMessage(
  listingId: string,
  userId: string,
  input: SendBazaarMessageInput
): Promise<MessageResult<MessageWithSender>> {
  const thread = await resolveThread(listingId, userId, input.buyerId);
  if (!thread.ok) {
    return thread;
  }

  if (thread.value.isSeller) {
    const existing = await prisma.bazaarMessage.findFirst({
      where: { listingId, buyerId: thread.value.buyerId },
      select: { id: true },
    });
    if (!existing) {
      return { ok: false, status: 404, error: 'Conversation not found.' };
    }
  }

  const message = await prisma.bazaarMessage.create({
    data: {
      listingId,
      buyerId: thread.value.buyerId,
      senderId: userId,
      content: input.content,
    },
    include: messageInclude,
  });

  const recipientId = thread.value.isSeller ? thread.value.buyerId : thread.value.sellerId;
  if (recipientId !== userId) {
    const snippet =
      input.content.length > 90 ? `${input.content.slice(0, 89).trimEnd()}…` : input.content;
    await createNotification({
      userId: recipientId,
      type: 'BAZAAR_MESSAGE_RECEIVED',
      title: 'Nová zpráva k inzerátu',
      message: `${message.sender.username} napsal/a k „${thread.value.listingTitle}“: ${snippet}`,
      bazaarListingId: listingId,
    });
  }

  return { ok: true, value: message };
}

export async function listConversations(
  listingId: string,
  userId: string
): Promise<MessageResult<ConversationSummary[]>> {
  const listing = await findListingHeader(listingId);
  if (listing === null) {
    return LISTING_NOT_FOUND;
  }
  if (listing.sellerId !== userId) {
    return { ok: false, status: 403, error: 'Only the seller can see conversations.' };
  }

  const latestPerBuyer = await prisma.bazaarMessage.findMany({
    where: { listingId },
    distinct: ['buyerId'],
    orderBy: { createdAt: 'desc' },
    include: { buyer: { select: personSelect } },
  });

  return {
    ok: true,
    value: latestPerBuyer.map((row) => ({
      buyer: row.buyer,
      lastMessage: { content: row.content, createdAt: row.createdAt },
    })),
  };
}