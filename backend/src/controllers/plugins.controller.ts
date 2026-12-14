import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import {
  listPluginsPaginationSchema,
  type CreatePluginInput,
  type ReviewPluginInput,
  type AdminUpdatePluginInput,
} from '../schemas/plugins.schema.js';
import type { PluginStatus } from '@prisma/client';

/**
 * Submits a new community UI plugin.
 * The plugin is automatically placed into PENDING status awaiting administrator approval.
 */
export async function submitPlugin(
  req: Request<{}, {}, CreatePluginInput>,
  res: Response
): Promise<void> {
  const authorId = req.user!.id;
  const { name, description, version, gameId, uiSchema, defaultState } = req.body;

  // Verify that the target board game exists
  const game = await prisma.game.findUnique({
    where: { id: gameId },
  });

  if (!game) {
    res.status(404).json({ error: 'Selected board game does not exist.' });
    return;
  }

  const plugin = await prisma.plugin.create({
    data: {
      name,
      description: description ?? null,
      version: version ?? '1.0.0',
      gameId,
      authorId,
      status: 'PENDING',
      uiSchema: uiSchema as unknown as Prisma.InputJsonValue,
      defaultState: defaultState ? (defaultState as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
    },
    include: {
      game: {
        select: {
          id: true,
          title: true,
          imageUrl: true,
        },
      },
      author: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
        },
      },
    },
  });

  res.status(201).json({
    message: 'Plugin submitted successfully and sent to admin approval queue.',
    plugin,
  });
}

/**
 * Lists all approved public plugins available for gaming sessions.
 */
export async function getApprovedPlugins(req: Request, res: Response): Promise<void> {
  const { gameId, search } = req.query;

  const parsedPagination = listPluginsPaginationSchema.safeParse(req.query);
  if (!parsedPagination.success) {
    res.status(400).json({ error: 'Invalid pagination parameters.' });
    return;
  }
  const { limit, offset } = parsedPagination.data;

  const whereClause: {
    status: PluginStatus;
    gameId?: string;
    OR?: Array<{
      name?: { contains: string; mode: 'insensitive' };
      description?: { contains: string; mode: 'insensitive' };
    }>;
  } = {
    status: 'APPROVED',
  };

  if (typeof gameId === 'string' && gameId.trim() !== '') {
    whereClause.gameId = gameId.trim();
  }

  if (typeof search === 'string' && search.trim() !== '') {
    const s = search.trim();
    whereClause.OR = [
      { name: { contains: s, mode: 'insensitive' } },
      { description: { contains: s, mode: 'insensitive' } },
    ];
  }

  const [plugins, total] = await Promise.all([
    prisma.plugin.findMany({
      where: whereClause,
      include: {
        game: {
          select: {
            id: true,
            title: true,
            imageUrl: true,
          },
        },
        author: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
        _count: {
          select: {
            sessions: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
      skip: offset,
    }),
    prisma.plugin.count({ where: whereClause }),
  ]);

  res.json({
    total,
    plugins,
    pagination: {
      total,
      limit,
      offset,
      hasMore: offset + plugins.length < total,
    },
  });
}

/**
 * Retrieves details of a specific plugin by ID.
 */
export async function getPluginById(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'Plugin ID is required.' });
    return;
  }

  const plugin = await prisma.plugin.findUnique({
    where: { id },
    include: {
      game: true,
      author: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
          bio: true,
        },
      },
    },
  });

  if (!plugin) {
    res.status(404).json({ error: 'Plugin not found.' });
    return;
  }

  // If plugin is not yet approved, only author or admin can view it
  if (plugin.status !== 'APPROVED') {
    const isAuthor = req.user?.id === plugin.authorId;
    const isAdmin = req.user?.role === 'ADMIN';

    if (!isAuthor && !isAdmin) {
      res.status(403).json({ error: 'This plugin is pending review and not yet publicly available.' });
      return;
    }
  }

  res.json({ plugin });
}

/**
 * Retrieves all plugins authored by the authenticated user.
 */
export async function getMyPlugins(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;

  const plugins = await prisma.plugin.findMany({
    where: { authorId: userId },
    include: {
      game: {
        select: {
          id: true,
          title: true,
          imageUrl: true,
        },
      },
      _count: {
        select: {
          sessions: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  res.json({
    total: plugins.length,
    plugins,
  });
}

/**
 * Admin: Lists all plugins with filtering by approval status.
 */
export async function adminGetPlugins(req: Request, res: Response): Promise<void> {
  const { status, gameId } = req.query;

  const whereClause: {
    status?: PluginStatus;
    gameId?: string;
  } = {};

  if (typeof status === 'string' && ['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
    whereClause.status = status as PluginStatus;
  }

  if (typeof gameId === 'string' && gameId.trim() !== '') {
    whereClause.gameId = gameId.trim();
  }

  const plugins = await prisma.plugin.findMany({
    where: whereClause,
    include: {
      game: {
        select: {
          id: true,
          title: true,
          imageUrl: true,
        },
      },
      author: {
        select: {
          id: true,
          username: true,
          email: true,
          avatarUrl: true,
        },
      },
      _count: {
        select: {
          sessions: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  res.json({
    total: plugins.length,
    plugins,
  });
}

/**
 * Admin: Approves or rejects a community plugin.
 */
export async function adminReviewPlugin(
  req: Request<{ id: string }, {}, ReviewPluginInput>,
  res: Response
): Promise<void> {
  const { id } = req.params;
  const { status, rejectionReason } = req.body;

  const plugin = await prisma.plugin.findUnique({
    where: { id },
  });

  if (!plugin) {
    res.status(404).json({ error: 'Plugin not found.' });
    return;
  }

  const updatedPlugin = await prisma.plugin.update({
    where: { id },
    data: {
      status,
      rejectionReason: status === 'REJECTED' ? (rejectionReason ?? null) : null,
    },
    include: {
      game: {
        select: {
          id: true,
          title: true,
        },
      },
      author: {
        select: {
          id: true,
          username: true,
          email: true,
        },
      },
    },
  });

  res.json({
    message: `Plugin status has been set to ${status}.`,
    plugin: updatedPlugin,
  });
}

/**
 * Admin: Updates plugin metadata, schema, or code.
 */
export async function adminUpdatePlugin(
  req: Request<{ id: string }, {}, AdminUpdatePluginInput>,
  res: Response
): Promise<void> {
  const { id } = req.params;
  const { name, description, version, uiSchema, defaultState } = req.body;

  const plugin = await prisma.plugin.findUnique({
    where: { id },
  });

  if (!plugin) {
    res.status(404).json({ error: 'Plugin not found.' });
    return;
  }

  const updatedPlugin = await prisma.plugin.update({
    where: { id },
    data: {
      ...(name ? { name } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(version ? { version } : {}),
      ...(uiSchema !== undefined ? { uiSchema: uiSchema as Prisma.InputJsonValue } : {}),
      ...(defaultState !== undefined ? { defaultState: defaultState as Prisma.InputJsonValue } : {}),
    },
    include: {
      game: {
        select: {
          id: true,
          title: true,
          imageUrl: true,
        },
      },
      author: {
        select: {
          id: true,
          username: true,
          email: true,
          avatarUrl: true,
        },
      },
      _count: {
        select: {
          sessions: true,
        },
      },
    },
  });

  res.json({
    message: 'Plugin code and metadata have been successfully updated.',
    plugin: updatedPlugin,
  });
}
