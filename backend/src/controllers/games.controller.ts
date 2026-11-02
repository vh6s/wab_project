import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import type { CreateGameInput } from '../schemas/games.schema.js';

/**
 * Retrieves a paginated list of board games with optional search, BGG rank/subdomain,
 * expansion, player count, category, ID list, and sorting parameters.
 */
export async function getGames(req: Request, res: Response): Promise<void> {
  const {
    search,
    category,
    subdomain,
    isExpansion,
    rankedOnly,
    minPlayers,
    maxPlayers,
    ids,
    sort = 'rank',
    page = '1',
    limit = '24',
  } = req.query;

  const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 24));
  const skip = (pageNum - 1) * limitNum;

  const whereClause: Prisma.GameWhereInput = {};

  if (typeof search === 'string' && search.trim() !== '') {
    const q = search.trim();
    const numQuery = Number(q);
    whereClause.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      ...(Number.isInteger(numQuery) && numQuery > 0 ? [{ bggId: numQuery }] : []),
    ];
  }

  if (typeof category === 'string' && category.trim() !== '' && category !== 'ALL') {
    whereClause.category = { contains: category.trim(), mode: 'insensitive' };
  }

  if (typeof subdomain === 'string' && subdomain.trim() !== '' && subdomain !== 'ALL') {
    switch (subdomain) {
      case 'strategy':
        whereClause.strategyGamesRank = { not: null };
        break;
      case 'family':
        whereClause.familyGamesRank = { not: null };
        break;
      case 'party':
        whereClause.partyGamesRank = { not: null };
        break;
      case 'thematic':
        whereClause.thematicRank = { not: null };
        break;
      case 'wargames':
        whereClause.wargamesRank = { not: null };
        break;
      case 'abstracts':
        whereClause.abstractsRank = { not: null };
        break;
      case 'cgs':
        whereClause.cgsRank = { not: null };
        break;
      case 'children':
        whereClause.childrensGamesRank = { not: null };
        break;
    }
  }

  if (isExpansion === 'true') {
    whereClause.isExpansion = true;
  } else if (isExpansion === 'false') {
    whereClause.isExpansion = false;
  }

  if (rankedOnly === 'true') {
    whereClause.bggRank = { not: null };
  }

  if (typeof minPlayers === 'string' && !isNaN(Number(minPlayers))) {
    whereClause.minPlayers = { lte: Number(minPlayers) };
  }

  if (typeof maxPlayers === 'string' && !isNaN(Number(maxPlayers))) {
    whereClause.maxPlayers = { gte: Number(maxPlayers) };
  }

  if (typeof ids === 'string' && ids.trim() !== '') {
    const idList = ids
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    whereClause.id = { in: idList };
  }

  let orderBy: Prisma.GameOrderByWithRelationInput | Prisma.GameOrderByWithRelationInput[] = [
    { bggRank: { sort: 'asc', nulls: 'last' } },
    { usersRated: 'desc' },
    { title: 'asc' },
  ];

  if (subdomain && typeof subdomain === 'string' && sort === 'rank') {
    const subdomainFieldMap: Record<string, keyof Prisma.GameOrderByWithRelationInput> = {
      strategy: 'strategyGamesRank',
      family: 'familyGamesRank',
      party: 'partyGamesRank',
      thematic: 'thematicRank',
      wargames: 'wargamesRank',
      abstracts: 'abstractsRank',
      cgs: 'cgsRank',
      children: 'childrensGamesRank',
    };
    const rankField = subdomainFieldMap[subdomain];
    if (rankField) {
      orderBy = [{ [rankField]: { sort: 'asc', nulls: 'last' } }, { usersRated: 'desc' }];
    }
  } else {
    switch (sort) {
      case 'rating':
        orderBy = [{ bayesAverage: { sort: 'desc', nulls: 'last' } }, { averageRating: { sort: 'desc', nulls: 'last' } }];
        break;
      case 'average':
        orderBy = [{ averageRating: { sort: 'desc', nulls: 'last' } }, { usersRated: 'desc' }];
        break;
      case 'popular':
        orderBy = [{ usersRated: 'desc' }, { bggRank: { sort: 'asc', nulls: 'last' } }];
        break;
      case 'year_desc':
        orderBy = [{ yearPublished: { sort: 'desc', nulls: 'last' } }, { usersRated: 'desc' }];
        break;
      case 'year_asc':
        orderBy = [{ yearPublished: { sort: 'asc', nulls: 'last' } }, { usersRated: 'desc' }];
        break;
      case 'title_asc':
        orderBy = { title: 'asc' };
        break;
      case 'title_desc':
        orderBy = { title: 'desc' };
        break;
      default:
        orderBy = [
          { bggRank: { sort: 'asc', nulls: 'last' } },
          { usersRated: 'desc' },
          { title: 'asc' },
        ];
        break;
    }
  }

  const [total, games] = await Promise.all([
    prisma.game.count({ where: whereClause }),
    prisma.game.findMany({
      where: whereClause,
      orderBy,
      skip,
      take: limitNum,
    }),
  ]);

  // If on page 1 with default query (no search/category/subdomain/ids), ensure Czech core games
  // (Prší, Poker, Kostky) are available at the front so session/plugin dropdowns always include them.
  let finalGames = games;
  const hasFilters = Boolean(search || category || subdomain || ids || isExpansion === 'true');
  if (pageNum === 1 && !hasFilters && sort === 'rank') {
    const coreGames = await prisma.game.findMany({
      where: { title: { in: ['Kostky', 'Prší', 'Poker'] } },
    });
    if (coreGames.length > 0) {
      const coreIds = new Set(coreGames.map((g) => g.id));
      const rest = games.filter((g) => !coreIds.has(g.id));
      finalGames = [...coreGames, ...rest].slice(0, limitNum);
    }
  }

  res.json({
    total,
    page: pageNum,
    limit: limitNum,
    totalPages: Math.max(1, Math.ceil(total / limitNum)),
    games: finalGames,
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
    bggId,
    title,
    description,
    minPlayers,
    maxPlayers,
    playTimeMinutes,
    minAge,
    category,
    imageUrl,
    yearPublished,
    bggRank,
    averageRating,
    bayesAverage,
    usersRated,
    isExpansion,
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
      bggId: bggId ?? null,
      title,
      description: description ?? null,
      minPlayers,
      maxPlayers,
      playTimeMinutes: playTimeMinutes ?? null,
      minAge: minAge ?? null,
      category: category ?? null,
      imageUrl: imageUrl ?? null,
      yearPublished: yearPublished ?? null,
      bggRank: bggRank ?? null,
      averageRating: averageRating ?? null,
      bayesAverage: bayesAverage ?? null,
      usersRated: usersRated ?? 0,
      isExpansion: isExpansion ?? false,
    },
  });

  res.status(201).json({
    message: 'Board game created successfully.',
    game,
  });
}
