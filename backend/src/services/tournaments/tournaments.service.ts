import type {
  ExperienceLevel,
  Prisma,
  SessionLocationType,
  TournamentFormat,
  TournamentStatus,
} from '@prisma/client';
import { prisma } from '../../db.js';
import type {
  CreateTournamentInput,
  ListTournamentsQuery,
  UpdateTournamentInput,
} from '../../schemas/tournaments.schema.js';
import { computeStandings, type TournamentStanding } from './tournament-bracket.engine.js';
import {
  announceGroupTournamentCreated,
  checkGroupEventAccess,
  getUserJoinedGroupIds,
  groupBadgeSelect,
  isUserJoinedGroupMember,
  resolveGroupForEventCreation,
  type GroupSummary,
} from '../group-activities.service.js';

export type TournamentServiceFailure = {
  ok: false;
  status: 400 | 403 | 404 | 409;
  error: string;
  code?: 'GROUP_MEMBERS_ONLY';
  group?: { id: string; name: string };
};

export type TournamentServiceResult<T> = { ok: true; value: T } | TournamentServiceFailure;

export interface TournamentActor {
  id: string;
  role: string;
}

const publicUserSelect = {
  id: true,
  username: true,
  avatarUrl: true,
  role: { select: { name: true } },
} satisfies Prisma.UserSelect;

const publicParticipantUserSelect = {
  id: true,
  username: true,
  avatarUrl: true,
} satisfies Prisma.UserSelect;

export const tournamentListInclude = {
  game: {
    select: {
      id: true,
      title: true,
      imageUrl: true,
      category: true,
      minPlayers: true,
      maxPlayers: true,
    },
  },
  plugin: {
    select: { id: true, name: true, version: true },
  },
  group: { select: groupBadgeSelect },
  organizer: { select: publicUserSelect },
  _count: { select: { participants: true, matches: true } },
} satisfies Prisma.TournamentInclude;

export const tournamentDetailInclude = {
  ...tournamentListInclude,
  participants: {
    include: {
      user: { select: publicParticipantUserSelect },
    },
    orderBy: [{ finalRank: 'asc' }, { seed: 'asc' }, { registeredAt: 'asc' }],
  },
  matches: {
    include: {
      player1: { include: { user: { select: publicParticipantUserSelect } } },
      player2: { include: { user: { select: publicParticipantUserSelect } } },
      winner: { include: { user: { select: publicParticipantUserSelect } } },
      session: { select: { id: true, inviteCode: true, status: true } },
    },
    orderBy: [{ stage: 'asc' }, { roundNumber: 'asc' }, { matchOrder: 'asc' }],
  },
} satisfies Prisma.TournamentInclude;

type TournamentListRecord = Prisma.TournamentGetPayload<{ include: typeof tournamentListInclude }>;
type TournamentDetailRecord = Prisma.TournamentGetPayload<{ include: typeof tournamentDetailInclude }>;

export function formatTournamentListItem(record: TournamentListRecord) {
  return {
    ...record,
    organizer: {
      id: record.organizer.id,
      username: record.organizer.username,
      avatarUrl: record.organizer.avatarUrl,
      role: record.organizer.role.name,
    },
  };
}

export function buildTournamentDetailPayload(record: TournamentDetailRecord) {
  const formatted = {
    ...record,
    organizer: {
      id: record.organizer.id,
      username: record.organizer.username,
      avatarUrl: record.organizer.avatarUrl,
      role: record.organizer.role.name,
    },
  };

  let standings: TournamentStanding[] = [];
  const groupStandings: Record<string, TournamentStanding[]> = {};

  if (record.format === 'ROUND_ROBIN' && record.status !== 'REGISTRATION') {
    const leagueMatches = record.matches.filter((m) => m.stage === 'LEAGUE');
    standings = computeStandings(record.participants, leagueMatches);
  } else if (record.format === 'GROUPS_AND_PLAYOFF' && record.status !== 'REGISTRATION') {
    const groupNames = Array.from(
      new Set(
        record.participants
          .map((p) => p.groupName)
          .filter((g): g is string => typeof g === 'string' && g.length > 0)
      )
    ).sort((a, b) => a.localeCompare(b));

    const groupMatches = record.matches.filter((m) => m.stage === 'GROUP');
    for (const groupName of groupNames) {
      groupStandings[groupName] = computeStandings(record.participants, groupMatches, groupName);
    }
  }

  return {
    tournament: formatted,
    standings,
    groupStandings,
  };
}

export async function createTournament(organizerId: string, input: CreateTournamentInput) {
  let effectiveIsPublic = input.isPublic ?? true;
  let resolvedGroup: GroupSummary | null = null;
  if (input.groupId) {
    const groupCheck = await resolveGroupForEventCreation(
      organizerId,
      input.groupId,
      effectiveIsPublic
    );
    if (!groupCheck.ok) {
      return groupCheck;
    }
    resolvedGroup = groupCheck.group;
    effectiveIsPublic = groupCheck.effectiveIsPublic;
  }

  const game = await prisma.game.findUnique({ where: { id: input.gameId }, select: { id: true } });
  if (!game) {
    return { ok: false, status: 404, error: 'Selected board game does not exist.' } as const;
  }

  if (input.pluginId) {
    const plugin = await prisma.plugin.findUnique({
      where: { id: input.pluginId },
      select: { id: true, status: true, gameId: true },
    });
    if (!plugin) {
      return { ok: false, status: 404, error: 'Selected plugin does not exist.' } as const;
    }
    if (plugin.status !== 'APPROVED') {
      return {
        ok: false,
        status: 400,
        error: 'Only approved community plugins can be attached to a tournament.',
      } as const;
    }
    if (plugin.gameId !== input.gameId) {
      return {
        ok: false,
        status: 400,
        error: 'The selected plugin is designed for a different board game.',
      } as const;
    }
  }

  const created = await prisma.tournament.create({
    data: {
      title: input.title,
      description: input.description ?? null,
      gameId: input.gameId,
      pluginId: input.pluginId ?? null,
      organizerId,
      groupId: resolvedGroup?.id ?? null,
      isPublic: effectiveIsPublic,
      format: input.format as TournamentFormat,
      status: 'REGISTRATION',
      locationType: input.locationType as SessionLocationType,
      location: input.location ?? null,
      startTime: new Date(input.startTime),
      minParticipants: input.minParticipants,
      maxParticipants: input.maxParticipants,
      groupCount: input.groupCount,
      advancingPerGroup: input.advancingPerGroup,
      rulesNotes: input.rulesNotes ?? null,
      prizeDescription: input.prizeDescription ?? null,
    },
    include: tournamentListInclude,
  });

  if (resolvedGroup) {
    await announceGroupTournamentCreated({
      groupId: resolvedGroup.id,
      groupName: resolvedGroup.name,
      creatorId: organizerId,
      creatorUsername: created.organizer.username,
      tournamentId: created.id,
      tournamentTitle: created.title,
      gameTitle: created.game.title,
    });
  }

  return { ok: true, value: formatTournamentListItem(created) } as const;
}

export async function listTournaments(
  query: ListTournamentsQuery,
  viewer?: TournamentActor
): Promise<TournamentServiceResult<{ items: ReturnType<typeof formatTournamentListItem>[]; pagination: { total: number; limit: number; offset: number } }>> {
  const andFilters: Prisma.TournamentWhereInput[] = [
    query.status && query.status !== 'ALL'
      ? { status: query.status as TournamentStatus }
      : { status: { not: 'CANCELLED' } },
  ];

  if (query.scope === 'my-groups') {
    if (!viewer) {
      return {
        ok: true,
        value: { items: [], pagination: { total: 0, limit: query.limit, offset: query.offset } },
      };
    }
    const joinedGroupIds = await getUserJoinedGroupIds(viewer.id);
    if (joinedGroupIds.length === 0) {
      return {
        ok: true,
        value: { items: [], pagination: { total: 0, limit: query.limit, offset: query.offset } },
      };
    }
    andFilters.push({ groupId: { in: joinedGroupIds } });
  } else if (query.groupId) {
    const targetGroup = await prisma.gameGroup.findUnique({
      where: { id: query.groupId },
      select: { id: true, visibility: true },
    });
    if (!targetGroup) {
      return {
        ok: true,
        value: { items: [], pagination: { total: 0, limit: query.limit, offset: query.offset } },
      };
    }
    const isMemberOrAdmin =
      viewer?.role === 'ADMIN' ||
      (viewer ? await isUserJoinedGroupMember(viewer.id, query.groupId) : false);
    if (targetGroup.visibility === 'PRIVATE' && !isMemberOrAdmin) {
      return { ok: false, status: 403, error: 'Only group members can view private group tournaments.' };
    }
    andFilters.push({ groupId: query.groupId });
    if (!isMemberOrAdmin) {
      andFilters.push({ isPublic: true });
    }
  } else {
    andFilters.push({ isPublic: true });
    andFilters.push({
      OR: [{ groupId: null }, { group: { visibility: 'PUBLIC' } }],
    });
  }

  if (query.format && query.format !== 'ALL') {
    andFilters.push({ format: query.format as TournamentFormat });
  }
  if (query.locationType) {
    andFilters.push({ locationType: query.locationType as SessionLocationType });
  }
  if (query.gameId) {
    andFilters.push({ gameId: query.gameId });
  }
  if (query.search) {
    andFilters.push({
      OR: [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        { location: { contains: query.search, mode: 'insensitive' } },
        { game: { title: { contains: query.search, mode: 'insensitive' } } },
      ],
    });
  }

  const where: Prisma.TournamentWhereInput = { AND: andFilters };

  const [rows, total] = await Promise.all([
    prisma.tournament.findMany({
      where,
      include: tournamentListInclude,
      orderBy: [{ startTime: 'asc' }, { createdAt: 'desc' }],
      skip: query.offset,
      take: query.limit,
    }),
    prisma.tournament.count({ where }),
  ]);

  return {
    ok: true,
    value: {
      items: rows.map(formatTournamentListItem),
      pagination: { total, limit: query.limit, offset: query.offset },
    },
  };
}

export async function listMyTournaments(userId: string) {
  const rows = await prisma.tournament.findMany({
    where: {
      OR: [{ organizerId: userId }, { participants: { some: { userId } } }],
    },
    include: tournamentListInclude,
    orderBy: [{ startTime: 'desc' }, { createdAt: 'desc' }],
  });

  return rows.map(formatTournamentListItem);
}

export async function getTournamentDetail(
  tournamentId: string,
  viewer?: TournamentActor
): Promise<TournamentServiceResult<ReturnType<typeof buildTournamentDetailPayload>>> {
  const record = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: tournamentDetailInclude,
  });

  if (!record) {
    return { ok: false, status: 404, error: 'Tournament not found.' };
  }

  const isParticipant = Boolean(
    viewer &&
      (record.organizerId === viewer.id ||
        record.participants.some((participant) => participant.userId === viewer.id))
  );
  const access = await checkGroupEventAccess({
    group: record.group,
    isPublic: record.isPublic,
    userId: viewer?.id,
    userRole: viewer?.role,
    isParticipant,
    notFoundMessage: 'Tournament not found.',
  });

  if (!access.allowed) {
    return {
      ok: false,
      status: access.status,
      error: access.error,
      ...(access.code ? { code: access.code } : {}),
      ...(access.group ? { group: access.group } : {}),
    };
  }

  return { ok: true, value: buildTournamentDetailPayload(record) };
}

export async function updateTournament(
  tournamentId: string,
  actor: TournamentActor,
  input: UpdateTournamentInput
) {
  const existing = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    select: { id: true, organizerId: true, status: true },
  });

  if (!existing) {
    return { ok: false, status: 404, error: 'Tournament not found.' } as const;
  }
  if (existing.organizerId !== actor.id && actor.role !== 'ADMIN') {
    return { ok: false, status: 403, error: 'Only the tournament organizer can edit it.' } as const;
  }
  if (existing.status !== 'REGISTRATION') {
    return {
      ok: false,
      status: 400,
      error: 'Tournament details can only be edited during registration.',
    } as const;
  }

  const updated = await prisma.tournament.update({
    where: { id: tournamentId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.locationType !== undefined ? { locationType: input.locationType } : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.startTime !== undefined ? { startTime: new Date(input.startTime) } : {}),
      ...(input.rulesNotes !== undefined ? { rulesNotes: input.rulesNotes } : {}),
      ...(input.prizeDescription !== undefined ? { prizeDescription: input.prizeDescription } : {}),
    },
    include: tournamentListInclude,
  });

  return { ok: true, value: formatTournamentListItem(updated) } as const;
}

export async function deleteTournament(tournamentId: string, actor: TournamentActor) {
  const existing = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    select: { id: true, organizerId: true },
  });

  if (!existing) {
    return { ok: false, status: 404, error: 'Tournament not found.' } as const;
  }
  if (existing.organizerId !== actor.id && actor.role !== 'ADMIN') {
    return { ok: false, status: 403, error: 'Only the tournament organizer or admin can delete it.' } as const;
  }

  await prisma.tournament.delete({ where: { id: tournamentId } });
  return { ok: true, value: null } as const;
}

export async function registerForTournament(
  tournamentId: string,
  userId: string,
  userRole?: string
) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: {
      group: { select: groupBadgeSelect },
      _count: { select: { participants: true } },
    },
  });

  if (!tournament) {
    return { ok: false, status: 404, error: 'Tournament not found.' } as const;
  }

  const access = await checkGroupEventAccess({
    group: tournament.group,
    isPublic: tournament.isPublic,
    userId,
    userRole,
    isParticipant: tournament.organizerId === userId,
    notFoundMessage: 'Tournament not found.',
  });

  if (!access.allowed) {
    return {
      ok: false,
      status: access.status,
      error: access.error,
      ...(access.code ? { code: access.code } : {}),
      ...(access.group ? { group: access.group } : {}),
    } as const;
  }

  if (tournament.status !== 'REGISTRATION') {
    return { ok: false, status: 400, error: 'Tournament registration is closed.' } as const;
  }

  const existing = await prisma.tournamentParticipant.findUnique({
    where: { tournamentId_userId: { tournamentId, userId } },
  });
  if (existing) {
    return { ok: false, status: 409, error: 'You are already registered for this tournament.' } as const;
  }

  if (tournament._count.participants >= tournament.maxParticipants) {
    return { ok: false, status: 400, error: 'Tournament has reached maximum participant capacity.' } as const;
  }

  const participant = await prisma.tournamentParticipant.create({
    data: { tournamentId, userId },
    include: { user: { select: publicParticipantUserSelect } },
  });

  return { ok: true, value: participant } as const;
}

export async function unregisterFromTournament(tournamentId: string, userId: string) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    select: { id: true, status: true },
  });
  if (!tournament) {
    return { ok: false, status: 404, error: 'Tournament not found.' } as const;
  }
  if (tournament.status !== 'REGISTRATION') {
    return { ok: false, status: 400, error: 'Cannot withdraw after the tournament has started.' } as const;
  }

  const participant = await prisma.tournamentParticipant.findUnique({
    where: { tournamentId_userId: { tournamentId, userId } },
  });
  if (!participant) {
    return { ok: false, status: 404, error: 'You are not registered for this tournament.' } as const;
  }

  await prisma.tournamentParticipant.delete({ where: { id: participant.id } });
  return { ok: true, value: null } as const;
}

export async function removeTournamentParticipant(
  tournamentId: string,
  targetUserId: string,
  actor: TournamentActor
) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    select: { id: true, organizerId: true, status: true },
  });
  if (!tournament) {
    return { ok: false, status: 404, error: 'Tournament not found.' } as const;
  }
  if (tournament.organizerId !== actor.id && actor.role !== 'ADMIN') {
    return { ok: false, status: 403, error: 'Only the tournament organizer can remove participants.' } as const;
  }
  if (tournament.status !== 'REGISTRATION') {
    return { ok: false, status: 400, error: 'Participants can only be removed before the tournament starts.' } as const;
  }

  const participant = await prisma.tournamentParticipant.findUnique({
    where: { tournamentId_userId: { tournamentId, userId: targetUserId } },
  });
  if (!participant) {
    return { ok: false, status: 404, error: 'Participant not found in this tournament.' } as const;
  }

  await prisma.tournamentParticipant.delete({ where: { id: participant.id } });
  return { ok: true, value: null } as const;
}

export type { ExperienceLevel };
