import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import type { SendBazaarMessageInput } from '../schemas/bazaar.schema.js';
import { createNotification } from './notifications.service.js';

const personSelect = { id: true, username: true, avatarUrl: true } satisfies Prisma.UserSelect;

const messageInclude = {
  sender: { select: personSelect },
} satisfies Prisma.BazaarMessageInclude;

type MessageWithSender = Prisma.BazaarMessageGetPayload<{ include: typeof messageInclude }>;

interface Person {
  id: string;
  username: string;
  avatarUrl: string | null;
}

export type MessageResult<T> =
  | { ok: true; value: T }
  | { ok: false; status: 400 | 403 | 404 | 409; error: string };

export interface ConversationSummary {
  buyer: Person;
  lastMessage: { content: string; createdAt: Date };
  unreadCount: number;
}

export interface ChatSummary {
  role: 'seller' | 'buyer';
  unreadCount: number;
  hasThread: boolean;
  conversationCount: number;
}

export interface UnreadThread {
  role: 'seller' | 'buyer';
  listing: { id: string; title: string };
  buyer: Person;
  sender: Person;
  unreadCount: number;
  lastMessage: { content: string; createdAt: Date };
}

export interface UnreadNotifications {
  total: number;
  items: UnreadThread[];
}

interface ThreadContext {
  buyerId: string;
  sellerId: string;
  listingTitle: string;
  isSeller: boolean;
  isListingSold: boolean;
}

const LISTING_NOT_FOUND = { ok: false, status: 404, error: 'Listing not found.' } as const;

/**
 * A thread is identified by the listing and the buyer. A buyer always writes in his own
 * thread, the seller has to name the buyer he is answering to.
 */
async function resolveThread(
  listingId: string,
  userId: string,
  requestedBuyerId: string | undefined
): Promise<MessageResult<ThreadContext>> {
  const listing = await prisma.bazaarListing.findUnique({
    where: { id: listingId },
    select: { sellerId: true, status: true, title: true },
  });
  if (!listing) {
    return LISTING_NOT_FOUND;
  }

  const context = {
    sellerId: listing.sellerId,
    listingTitle: listing.title,
    isListingSold: listing.status === 'SOLD',
  };

  if (listing.sellerId !== userId) {
    return { ok: true, value: { ...context, buyerId: userId, isSeller: false } };
  }

  if (!requestedBuyerId || requestedBuyerId === userId) {
    return { ok: false, status: 400, error: 'A buyer must be selected.' };
  }

  return { ok: true, value: { ...context, buyerId: requestedBuyerId, isSeller: true } };
}

async function markThreadAsRead(listingId: string, buyerId: string, readerId: string): Promise<void> {
  await prisma.bazaarMessage.updateMany({
    where: { listingId, buyerId, senderId: { not: readerId }, readAt: null },
    data: { readAt: new Date() },
  });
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

  const { buyerId } = thread.value;
  const messages = await prisma.bazaarMessage.findMany({
    where: { listingId, buyerId },
    include: messageInclude,
    orderBy: { createdAt: 'asc' },
    take: 200,
  });

  await markThreadAsRead(listingId, buyerId, userId);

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

  const { buyerId, sellerId, listingTitle, isSeller, isListingSold } = thread.value;
  const existing = await prisma.bazaarMessage.findFirst({
    where: { listingId, buyerId },
    select: { id: true },
  });

  if (!existing && isSeller) {
    return { ok: false, status: 404, error: 'Conversation not found.' };
  }
  if (!existing && isListingSold) {
    return { ok: false, status: 409, error: 'This listing has already been sold.' };
  }

  const message = await prisma.bazaarMessage.create({
    data: { listingId, buyerId, senderId: userId, content: input.content },
    include: messageInclude,
  });

  const recipientId = isSeller ? buyerId : sellerId;
  if (recipientId !== userId) {
    const snippet =
      input.content.length > 90 ? `${input.content.slice(0, 89).trimEnd()}…` : input.content;
    await createNotification({
      userId: recipientId,
      type: 'BAZAAR_MESSAGE_RECEIVED',
      title: 'Nová zpráva k inzerátu',
      message: `${message.sender.username} napsal/a k „${listingTitle}“: ${snippet}`,
      bazaarListingId: listingId,
    });
  }

  return { ok: true, value: message };
}

export async function listConversations(
  listingId: string,
  userId: string
): Promise<MessageResult<ConversationSummary[]>> {
  const listing = await prisma.bazaarListing.findUnique({
    where: { id: listingId },
    select: { sellerId: true },
  });
  if (!listing) {
    return LISTING_NOT_FOUND;
  }
  if (listing.sellerId !== userId) {
    return { ok: false, status: 403, error: 'Only the seller can see conversations.' };
  }

  const [latestPerBuyer, unreadGroups] = await Promise.all([
    prisma.bazaarMessage.findMany({
      where: { listingId },
      distinct: ['buyerId'],
      orderBy: { createdAt: 'desc' },
      include: { buyer: { select: personSelect } },
    }),
    prisma.bazaarMessage.groupBy({
      by: ['buyerId'],
      where: { listingId, senderId: { not: userId }, readAt: null },
      _count: { _all: true },
    }),
  ]);

  const unreadByBuyer = new Map(
    unreadGroups.map((group): [string, number] => [group.buyerId, group._count._all])
  );

  return {
    ok: true,
    value: latestPerBuyer.map((row) => ({
      buyer: row.buyer,
      lastMessage: { content: row.content, createdAt: row.createdAt },
      unreadCount: unreadByBuyer.get(row.buyerId) ?? 0,
    })),
  };
}

/**
 * Counts for the call to action on the listing detail. It never marks anything as read,
 * messages are read only when the thread itself is opened.
 */
export async function getChatSummary(
  listingId: string,
  userId: string
): Promise<MessageResult<ChatSummary>> {
  const listing = await prisma.bazaarListing.findUnique({
    where: { id: listingId },
    select: { sellerId: true },
  });
  if (!listing) {
    return LISTING_NOT_FOUND;
  }

  if (listing.sellerId === userId) {
    const [unreadCount, buyers] = await Promise.all([
      prisma.bazaarMessage.count({
        where: { listingId, senderId: { not: userId }, readAt: null },
      }),
      prisma.bazaarMessage.findMany({
        where: { listingId },
        distinct: ['buyerId'],
        select: { buyerId: true },
      }),
    ]);

    return {
      ok: true,
      value: {
        role: 'seller',
        unreadCount,
        hasThread: buyers.length > 0,
        conversationCount: buyers.length,
      },
    };
  }

  const [unreadCount, totalCount] = await Promise.all([
    prisma.bazaarMessage.count({
      where: { listingId, buyerId: userId, senderId: { not: userId }, readAt: null },
    }),
    prisma.bazaarMessage.count({ where: { listingId, buyerId: userId } }),
  ]);

  return {
    ok: true,
    value: {
      role: 'buyer',
      unreadCount,
      hasThread: totalCount > 0,
      conversationCount: totalCount > 0 ? 1 : 0,
    },
  };
}

/** Unread conversations of a user, both as a seller and as a buyer, for the navbar bell. */
export async function listUnreadNotifications(userId: string): Promise<UnreadNotifications> {
  const unread = await prisma.bazaarMessage.findMany({
    where: {
      readAt: null,
      senderId: { not: userId },
      OR: [{ buyerId: userId }, { listing: { sellerId: userId } }],
    },
    include: {
      sender: { select: personSelect },
      buyer: { select: personSelect },
      listing: { select: { id: true, title: true, sellerId: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });

  const threads = new Map<string, UnreadThread>();
  for (const message of unread) {
    const key = `${message.listingId}:${message.buyerId}`;
    const existing = threads.get(key);
    if (existing) {
      existing.unreadCount += 1;
      continue;
    }

    threads.set(key, {
      role: message.listing.sellerId === userId ? 'seller' : 'buyer',
      listing: { id: message.listing.id, title: message.listing.title },
      buyer: message.buyer,
      sender: message.sender,
      unreadCount: 1,
      lastMessage: { content: message.content, createdAt: message.createdAt },
    });
  }

  const items = [...threads.values()];
  return { total: items.reduce((sum, thread) => sum + thread.unreadCount, 0), items };
}