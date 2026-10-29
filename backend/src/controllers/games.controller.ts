import type { Request, Response } from 'express';
import { prisma } from '../db.js';
import type { CreateGameInput } from '../schemas/games.schema.js';

/**
 * Retrieves a list of board games with optional search, player count, and category filtering.
 */
export async function getGames(req: Request, res: Response): Promise<void> {
  const { search, category, minPlayers, maxPlayers } = req.query;

  const whereClause: {
    category?: { contains: string; mode: 'insensitive' };
    minPlayers?: { lte: number };
    maxPlayers?: { gte: number };
    OR?: Array<{
      title?: { contains: string; mode: 'insensitive' };
      description?: { contains: string; mode: 'insensitive' };
    }>;
  } = {};

  if (typeof search === 'string' && search.trim() !== '') {
    whereClause.OR = [
      { title: { contains: search.trim(), mode: 'insensitive' } },
      { description: { contains: search.trim(), mode: 'insensitive' } },
    ];
  }

  if (typeof category === 'string' && category.trim() !== '') {
    whereClause.category = { contains: category.trim(), mode: 'insensitive' };
  }

  if (typeof minPlayers === 'string' && !isNaN(Number(minPlayers))) {
    whereClause.minPlayers = { lte: Number(minPlayers) };
  }

  if (typeof maxPlayers === 'string' && !isNaN(Number(maxPlayers))) {
    whereClause.maxPlayers = { gte: Number(maxPlayers) };
  }

  const games = await prisma.game.findMany({
    where: whereClause,
    orderBy: {
      title: 'asc',
    },
  });

  res.json({
    total: games.length,
    games,
  });
}

/**
 * Retrieves a single board game by its ID.
 */
export async function getGameById(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'A valid Game ID string is required.' });
    return;
  }

  const game = await prisma.game.findUnique({
    where: { id },
  });

  if (!game) {
    res.status(404).json({ error: 'Board game not found.' });
    return;
  }

  res.json({ game });
}

/**
 * Creates a new board game entry in the central catalog.
 */
export async function createGame(
  req: Request<{}, {}, CreateGameInput>,
  res: Response
): Promise<void> {
  const {
    title,
    description,
    minPlayers,
    maxPlayers,
    playTimeMinutes,
    minAge,
    category,
    imageUrl,
  } = req.body;

  const existingGame = await prisma.game.findUnique({
    where: { title },
  });

  if (existingGame) {
    res.status(409).json({ error: 'A board game with this title already exists in the catalog.' });
    return;
  }

  const game = await prisma.game.create({
    data: {
      title,
      description: description ?? null,
      minPlayers,
      maxPlayers,
      playTimeMinutes: playTimeMinutes ?? null,
      minAge: minAge ?? null,
      category: category ?? null,
      imageUrl: imageUrl ?? null,
    },
  });

  res.status(201).json({
    message: 'Board game created successfully.',
    game,
  });
}
