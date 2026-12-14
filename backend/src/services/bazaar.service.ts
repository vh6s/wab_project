import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import type {
  CreateListingInput,
  ListListingsQuery,
  UpdateListingInput,
} from '../schemas/bazaar.schema.js';

export const listingInclude = {
  seller: { select: { id: true, username: true, avatarUrl: true } },
  game: { select: { id: true, title: true, imageUrl: true } },
} satisfies Prisma.BazaarListingInclude;

export type ServiceResult<T> =
  | { ok: true; value: T }
  | { ok: false; status: 403 | 404; error: string };

export interface Actor {
  id: string;
  role: string;
}

function toListingFields(input: UpdateListingInput) {
  return {
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.price !== undefined ? { price: input.price } : {}),
    ...(input.city !== undefined ? { city: input.city } : {}),
    ...(input.condition !== undefined ? { condition: input.condition } : {}),
    ...(input.gameId !== undefined ? { gameId: input.gameId } : {}),
    ...(input.status !== undefined ? { status: input.status } : {}),
  };
}

async function gameExists(gameId: string): Promise<boolean> {
  const game = await prisma.game.findUnique({ where: { id: gameId }, select: { id: true } });
  return game !== null;
}

export async function createListing(
  sellerId: string,
  input: CreateListingInput
): Promise<ServiceResult<Prisma.BazaarListingGetPayload<{ include: typeof listingInclude }>>> {
  if (input.gameId && !(await gameExists(input.gameId))) {
    return { ok: false, status: 404, error: 'Board game not found.' };
  }

  const listing = await prisma.bazaarListing.create({
    data: { ...toListingFields(input), title: input.title, price: input.price, sellerId },
    include: listingInclude,
  });

  return { ok: true, value: listing };
}

export async function listListings(query: ListListingsQuery) {
  const priceFilter: Prisma.IntFilter = {
    ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
    ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
  };

  const where: Prisma.BazaarListingWhereInput = {
    status: 'ACTIVE',
    ...(query.gameId !== undefined ? { gameId: query.gameId } : {}),
    ...(query.city !== undefined ? { city: { equals: query.city, mode: 'insensitive' } } : {}),
    ...(query.condition !== undefined ? { condition: query.condition } : {}),
    ...(query.search !== undefined
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(Object.keys(priceFilter).length > 0 ? { price: priceFilter } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.bazaarListing.findMany({
      where,
      include: listingInclude,
      orderBy: { createdAt: 'desc' },
      skip: query.offset,
      take: query.limit,
    }),
    prisma.bazaarListing.count({ where }),
  ]);

  return { items, total };
}

export function listMyListings(sellerId: string) {
  return prisma.bazaarListing.findMany({
    where: { sellerId },
    include: listingInclude,
    orderBy: { createdAt: 'desc' },
  });
}

export function findListing(listingId: string) {
  return prisma.bazaarListing.findUnique({ where: { id: listingId }, include: listingInclude });
}

export async function authorizeChange(
  listingId: string,
  actor: Actor,
  allowAdmin: boolean
): Promise<ServiceResult<null>> {
  const existing = await prisma.bazaarListing.findUnique({
    where: { id: listingId },
    select: { sellerId: true },
  });

  if (!existing) {
    return { ok: false, status: 404, error: 'Listing not found.' };
  }

  const isOwner = existing.sellerId === actor.id;
  const isAllowedAdmin = allowAdmin && actor.role === 'ADMIN';
  if (!isOwner && !isAllowedAdmin) {
    return { ok: false, status: 403, error: 'You can only change your own listings.' };
  }

  return { ok: true, value: null };
}

export async function updateListing(
  listingId: string,
  actor: Actor,
  input: UpdateListingInput
): Promise<ServiceResult<Prisma.BazaarListingGetPayload<{ include: typeof listingInclude }>>> {
  const access = await authorizeChange(listingId, actor, false);
  if (!access.ok) {
    return access;
  }

  if (input.gameId && !(await gameExists(input.gameId))) {
    return { ok: false, status: 404, error: 'Board game not found.' };
  }

  const listing = await prisma.bazaarListing.update({
    where: { id: listingId },
    data: toListingFields(input),
    include: listingInclude,
  });

  return { ok: true, value: listing };
}

export async function deleteListing(listingId: string, actor: Actor): Promise<ServiceResult<null>> {
  const access = await authorizeChange(listingId, actor, true);
  if (!access.ok) {
    return access;
  }

  await prisma.bazaarListing.delete({ where: { id: listingId } });
  return { ok: true, value: null };
}


export async function listWishlistAlerts(userId: string) {
  const wished = await prisma.userGameCollection.findMany({
    where: { userId, inWishlist: true },
    select: { gameId: true },
  });

  const gameIds = wished.map((entry) => entry.gameId);
  if (gameIds.length === 0) {
    return [];
  }

  return prisma.bazaarListing.findMany({
    where: { status: 'ACTIVE', gameId: { in: gameIds }, sellerId: { not: userId } },
    include: listingInclude,
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
}