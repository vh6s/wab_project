import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import {
  collectionPaginationSchema,
  type UpdateCollectionItemInput,
} from '../schemas/collection.schema.js';

/**
 * Retrieves the authenticated user's board game collection, favorites, and wishlist.
 */
export async function getMyCollection(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { type } = req.query;

  const pagination = collectionPaginationSchema.safeParse(req.query);
  if (!pagination.success) {
    res.status(400).json({ error: 'Invalid pagination parameters.' });
    return;
  }
  const { limit, offset } = pagination.data;

  const whereClause: Prisma.UserGameCollectionWhereInput = { userId };

  if (type === 'owned') {
    whereClause.isOwned = true;
  } else if (type === 'favorites') {
    whereClause.isFavorite = true;
  } else if (type === 'wishlist') {
    whereClause.inWishlist = true;
  }

  const [items, total, totalOwned, totalFavorites, totalWishlist] = await Promise.all([
    prisma.userGameCollection.findMany({
      where: whereClause,
      include: {
        game: true,
      },
      orderBy: {
        updatedAt: 'desc',
      },
            skip: offset,
      ...(limit !== undefined ? { take: limit } : {}),
    }),
    prisma.userGameCollection.count({ where: whereClause }),
    prisma.userGameCollection.count({ where: { userId, isOwned: true } }),
    prisma.userGameCollection.count({ where: { userId, isFavorite: true } }),
    prisma.userGameCollection.count({ where: { userId, inWishlist: true } }),
  ]);

  res.json({
    summary: {
      totalItems: items.length,
      totalOwned,
      totalFavorites,
      totalWishlist,
    },
    pagination: {
      total,
      limit: limit ?? null,
      offset,
    },
    items,
  });
}

/**
 * Retrieves a single game's collection status for the authenticated user.
 */
export async function getGameCollectionStatus(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { gameId } = req.params;

  if (!gameId || typeof gameId !== 'string') {
    res.status(400).json({ error: 'Valid Game ID is required.' });
    return;
  }

  const item = await prisma.userGameCollection.findUnique({
    where: {
      userId_gameId: {
        userId,
        gameId,
      },
    },
    include: {
      game: true,
    },
  });

  if (!item) {
    res.json({
      status: {
        isOwned: false,
        isFavorite: false,
        inWishlist: false,
        rating: null,
        notes: null,
      },
    });
    return;
  }

  res.json({ status: item });
}

/**
 * Upserts personal collection status (owned, favorite, wishlist, rating, notes) for a game.
 */
export async function updateGameCollectionStatus(
  req: Request<{ gameId: string }, {}, UpdateCollectionItemInput>,
  res: Response
): Promise<void> {
  const userId = req.user!.id;
  const { gameId } = req.params;
  const { isOwned, isFavorite, inWishlist, rating, notes } = req.body;

  if (!gameId || typeof gameId !== 'string') {
    res.status(400).json({ error: 'Valid Game ID is required.' });
    return;
  }

  // Verify game exists
  const game = await prisma.game.findUnique({
    where: { id: gameId },
  });

  if (!game) {
    res.status(404).json({ error: 'Board game not found.' });
    return;
  }

  // Upsert user collection entry
  const updatedItem = await prisma.userGameCollection.upsert({
    where: {
      userId_gameId: {
        userId,
        gameId,
      },
    },
    update: {
      ...(typeof isOwned === 'boolean' ? { isOwned } : {}),
      ...(typeof isFavorite === 'boolean' ? { isFavorite } : {}),
      ...(typeof inWishlist === 'boolean' ? { inWishlist } : {}),
      ...(rating !== undefined ? { rating } : {}),
      ...(notes !== undefined ? { notes } : {}),
    },
    create: {
      userId,
      gameId,
      isOwned: isOwned ?? false,
      isFavorite: isFavorite ?? false,
      inWishlist: inWishlist ?? false,
      rating: rating ?? null,
      notes: notes ?? null,
    },
    include: {
      game: true,
    },
  });

  res.json({
    message: 'Game collection status updated.',
    status: updatedItem,
  });
}

/**
 * Removes a game from the user's collection.
 */
export async function removeFromCollection(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const { gameId } = req.params;

  if (!gameId || typeof gameId !== 'string') {
    res.status(400).json({ error: 'Valid Game ID is required.' });
    return;
  }

  await prisma.userGameCollection.deleteMany({
    where: {
      userId,
      gameId,
    },
  });

  res.json({
    message: 'Game removed from personal collection.',
  });
}

/**
 * Retrieves public collection of another player by their User ID.
 */
export async function getUserPublicCollection(req: Request, res: Response): Promise<void> {
  const { id: targetUserId } = req.params;

  if (!targetUserId || typeof targetUserId !== 'string') {
    res.status(400).json({ error: 'Valid User ID is required.' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, username: true, avatarUrl: true },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const [items, totalOwned, totalFavorites, totalWishlist] = await Promise.all([
        prisma.userGameCollection.findMany({
      where: { userId: targetUserId },
      select: {
        id: true,
        gameId: true,
        isOwned: true,
        isFavorite: true,
        inWishlist: true,
        rating: true,
        updatedAt: true,
        game: true,
      },
      orderBy: {
        updatedAt: 'desc',
      },
    }),
    prisma.userGameCollection.count({ where: { userId: targetUserId, isOwned: true } }),
    prisma.userGameCollection.count({ where: { userId: targetUserId, isFavorite: true } }),
    prisma.userGameCollection.count({ where: { userId: targetUserId, inWishlist: true } }),
  ]);

  res.json({
    player: user,
    summary: {
      totalItems: items.length,
      totalOwned,
      totalFavorites,
      totalWishlist,
    },
    items,
  });
}

