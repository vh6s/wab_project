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

export type TournamentServiceResult<T> =
  | { ok: true; value: T }
  | { ok: false; status: 400 | 403 | 404 | 409; error: string };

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
      format: input.format as TournamentFormat,
      status: 'REGISTRATION',
      locationType: input.locationType as SessionLocationType,
      location: input.locationType === 'OFFLINE' ? (input.location ?? null) : null,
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

  return { ok: true, value: formatTournamentListItem(created) } as const;
}

export async function listTournaments(query: ListTournamentsQuery) {
  const where: Prisma.TournamentWhereInput = {
    ...(query.status && query.status !== 'ALL'
      ? { status: query.status as TournamentStatus }
      : { status: { not: 'CANCELLED' } }),
    ...(query.format && query.format !== 'ALL'
      ? { format: query.format as TournamentFormat }
      : {}),
    ...(query.locationType ? { locationType: query.locationType as SessionLocationType } : {}),
    ...(query.gameId ? { gameId: query.gameId } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
            { location: { contains: query.search, mode: 'insensitive' } },
            { game: { title: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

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
    items: rows.map(formatTournamentListItem),
    pagination: { total, limit: query.limit, offset: query.offset },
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

export async function getTournamentDetail(tournamentId: string) {
  const record = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: tournamentDetailInclude,
  });

  if (!record) return null;
  return buildTournamentDetailPayload(record);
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

export async function registerForTournament(tournamentId: string, userId: string) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: { _count: { select: { participants: true } } },
  });

  if (!tournament) {
    return { ok: false, status: 404, error: 'Tournament not found.' } as const;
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
