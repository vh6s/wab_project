import type { Prisma, TournamentStatus } from '@prisma/client';
import { prisma } from '../../db.js';
import type { RecordMatchResultInput } from '../../schemas/tournaments.schema.js';
import {
  assignParticipantsToGroups,
  computeStandings,
  generateRoundRobinMatches,
  generateSingleEliminationMatches,
  selectPlayoffAdvancers,
  type GeneratedBracketMatch,
} from './tournament-bracket.engine.js';
import {
  buildTournamentDetailPayload,
  tournamentDetailInclude,
  type TournamentActor,
} from './tournaments.service.js';
import { createNotifications } from '../notifications.service.js';

/**
 * Persists a generated elimination bracket inside an active Prisma transaction,
 * resolving `tempIndex` pointers into real PostgreSQL UUIDs for `nextMatchId`.
 */
async function persistBracketMatches(
  tx: Prisma.TransactionClient,
  tournamentId: string,
  generatedMatches: GeneratedBracketMatch[]
): Promise<void> {
  const createdIds = new Map<number, string>();

  // Create matches starting from the final round backwards so `nextMatchId` already exists
  const sorted = [...generatedMatches].sort((a, b) => b.roundNumber - a.roundNumber || a.matchOrder - b.matchOrder);
  for (const m of sorted) {
    const nextMatchId = m.nextMatchTempIndex !== null ? createdIds.get(m.nextMatchTempIndex) ?? null : null;
    const created = await tx.tournamentMatch.create({
      data: {
        tournamentId,
        stage: m.stage,
        roundNumber: m.roundNumber,
        matchOrder: m.matchOrder,
        player1Id: m.player1Id,
        player2Id: m.player2Id,
        winnerId: m.winnerId,
        status: m.status,
        nextMatchId,
        nextMatchSlot: m.nextMatchSlot,
        completedAt: m.status === 'BYE' ? new Date() : null,
      },
      select: { id: true },
    });
    createdIds.set(m.tempIndex, created.id);
  }
}

/**
 * Starts a tournament: locks registrations, assigns deterministic seeds, and generates
 * the initial bracket, round-robin league schedule, or group-stage schedule.
 */
export async function startTournament(tournamentId: string, actor: TournamentActor) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: {
      participants: { orderBy: { registeredAt: 'asc' } },
    },
  });

  if (!tournament) {
    return { ok: false, status: 404, error: 'Tournament not found.' } as const;
  }
  if (tournament.organizerId !== actor.id && actor.role !== 'ADMIN') {
    return { ok: false, status: 403, error: 'Only the tournament organizer can start it.' } as const;
  }
  if (tournament.status !== 'REGISTRATION') {
    return { ok: false, status: 400, error: 'Tournament has already started or finished.' } as const;
  }
  const requiredPlayers = Math.max(2, tournament.minParticipants);
  if (tournament.participants.length < requiredPlayers) {
    return {
      ok: false,
      status: 400,
      error: `At least ${requiredPlayers} registered players are required to start.`,
    } as const;
  }

  if (
    tournament.format === 'GROUPS_AND_PLAYOFF' &&
    tournament.participants.length < tournament.groupCount * 2
  ) {
    return {
      ok: false,
      status: 400,
      error: `At least ${tournament.groupCount * 2} players are required for ${tournament.groupCount} groups.`,
    } as const;
  }

  const seededIds = tournament.participants.map((p) => p.id);

  const detail = await prisma.$transaction(async (tx) => {
    for (let i = 0; i < seededIds.length; i += 1) {
      await tx.tournamentParticipant.update({
        where: { id: seededIds[i]! },
        data: { seed: i + 1 },
      });
    }

    if (tournament.format === 'SINGLE_ELIMINATION') {
      const bracket = generateSingleEliminationMatches(seededIds, 'PLAYOFF');
      await persistBracketMatches(tx, tournamentId, bracket);
      await tx.tournament.update({
        where: { id: tournamentId },
        data: { status: 'IN_PROGRESS' },
      });
    } else if (tournament.format === 'ROUND_ROBIN') {
      const schedule = generateRoundRobinMatches(seededIds, 'LEAGUE', null);
      await tx.tournamentMatch.createMany({
        data: schedule.map((m) => ({ tournamentId, ...m })),
      });
      await tx.tournament.update({
        where: { id: tournamentId },
        data: { status: 'IN_PROGRESS' },
      });
    } else {
      const assignments = assignParticipantsToGroups(seededIds, tournament.groupCount);
      const groupBuckets = new Map<string, string[]>();

      for (const item of assignments) {
        await tx.tournamentParticipant.update({
          where: { id: item.participantId },
          data: { groupName: item.groupName },
        });
        const bucket = groupBuckets.get(item.groupName) ?? [];
        bucket.push(item.participantId);
        groupBuckets.set(item.groupName, bucket);
      }

      for (const [groupName, memberIds] of groupBuckets.entries()) {
        const groupSchedule = generateRoundRobinMatches(memberIds, 'GROUP', groupName);
        await tx.tournamentMatch.createMany({
          data: groupSchedule.map((m) => ({ tournamentId, ...m })),
        });
      }

      await tx.tournament.update({
        where: { id: tournamentId },
        data: { status: 'GROUP_STAGE' },
      });
    }

    return tx.tournament.findUniqueOrThrow({
      where: { id: tournamentId },
      include: tournamentDetailInclude,
    });
  });

  const recipients = detail.participants
    .map((participant) => participant.userId)
    .filter((participantUserId) => participantUserId !== actor.id);

  if (recipients.length > 0) {
    await createNotifications(
      recipients.map((recipientUserId) => ({
        userId: recipientUserId,
        type: 'TOURNAMENT_STARTED' as const,
        title: 'Turnaj byl zahájen',
        message: `Turnaj „${detail.title}“ (${detail.game.title}) byl rozlosován a spuštěn.`,
        tournamentId: detail.id,
      }))
    );
  }

  return { ok: true, value: buildTournamentDetailPayload(detail) } as const;
}

/**
 * Transitions a `GROUPS_AND_PLAYOFF` tournament from finished groups into the Playoff bracket.
 */
export async function advanceGroupsToPlayoff(tournamentId: string, actor: TournamentActor) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: tournamentDetailInclude,
  });

  if (!tournament) {
    return { ok: false, status: 404, error: 'Tournament not found.' } as const;
  }
  if (tournament.organizerId !== actor.id && actor.role !== 'ADMIN') {
    return { ok: false, status: 403, error: 'Only the tournament organizer can advance to playoffs.' } as const;
  }
  if (tournament.format !== 'GROUPS_AND_PLAYOFF' || tournament.status !== 'GROUP_STAGE') {
    return { ok: false, status: 400, error: 'Tournament is not currently in the group stage.' } as const;
  }

  const groupMatches = tournament.matches.filter((m) => m.stage === 'GROUP');
  if (groupMatches.some((m) => m.status !== 'COMPLETED')) {
    return {
      ok: false,
      status: 400,
      error: 'All group stage matches must be completed before generating playoffs.',
    } as const;
  }

  const { groupStandings } = buildTournamentDetailPayload(tournament);
  const advancers = selectPlayoffAdvancers(groupStandings, tournament.advancingPerGroup);
  if (advancers.length < 2) {
    return { ok: false, status: 400, error: 'Not enough advancing players for playoff bracket.' } as const;
  }

  const detail = await prisma.$transaction(async (tx) => {
    const bracket = generateSingleEliminationMatches(advancers, 'PLAYOFF');
    await persistBracketMatches(tx, tournamentId, bracket);
    await tx.tournament.update({
      where: { id: tournamentId },
      data: { status: 'PLAYOFF' },
    });

    return tx.tournament.findUniqueOrThrow({
      where: { id: tournamentId },
      include: tournamentDetailInclude,
    });
  });

  return { ok: true, value: buildTournamentDetailPayload(detail) } as const;
}

/**
 * Shared internal helper to persist match outcome, propagate bracket progression,
 * and finalize tournament rankings upon completion.
 */
export async function applyMatchResult(
  tournamentId: string,
  matchId: string,
  input: RecordMatchResultInput
) {
  const match = await prisma.tournamentMatch.findUnique({
    where: { id: matchId },
    include: { tournament: { select: { id: true, format: true, status: true } } },
  });

  if (!match || match.tournamentId !== tournamentId) {
    return { ok: false, status: 404, error: 'Tournament match not found.' } as const;
  }
  if (match.status === 'COMPLETED') {
    return { ok: false, status: 409, error: 'This match result has already been recorded.' } as const;
  }
  const activeTournamentStatuses: TournamentStatus[] = ['IN_PROGRESS', 'GROUP_STAGE', 'PLAYOFF'];
  if (!activeTournamentStatuses.includes(match.tournament.status)) {
    return {
      ok: false,
      status: 400,
      error: 'Results can only be recorded while the tournament is in progress.',
    } as const;
  }
  if (match.status === 'BYE') {
    return { ok: false, status: 400, error: 'Automatic BYE matches cannot be modified.' } as const;
  }
  if (!match.player1Id || !match.player2Id) {
    return { ok: false, status: 400, error: 'Both players must be assigned before recording a result.' } as const;
  }

  if (match.stage === 'PLAYOFF' && input.isDraw) {
    return { ok: false, status: 400, error: 'Draws are not permitted in elimination playoff matches.' } as const;
  }

  const isDraw = Boolean(input.isDraw);
  let resolvedWinnerId: string | null = input.winnerId ?? null;

  if (!isDraw) {
    if (
      !resolvedWinnerId ||
      (resolvedWinnerId !== match.player1Id && resolvedWinnerId !== match.player2Id)
    ) {
      return {
        ok: false,
        status: 400,
        error: 'A valid match winner belonging to this matchup must be selected.',
      } as const;
    }
  } else {
    resolvedWinnerId = null;
  }

  const detail = await prisma.$transaction(async (tx) => {
    await tx.tournamentMatch.update({
      where: { id: matchId },
      data: {
        player1Score: input.player1Score ?? null,
        player2Score: input.player2Score ?? null,
        winnerId: resolvedWinnerId,
        isDraw,
        status: 'COMPLETED',
        completedAt: new Date(),
      },
    });

    // Propagate winner into next bracket match if applicable
    if (match.nextMatchId && resolvedWinnerId) {
      const nextMatch = await tx.tournamentMatch.findUnique({ where: { id: match.nextMatchId } });
      if (nextMatch) {
        const updatedP1 = match.nextMatchSlot === 1 ? resolvedWinnerId : nextMatch.player1Id;
        const updatedP2 = match.nextMatchSlot === 2 ? resolvedWinnerId : nextMatch.player2Id;
        await tx.tournamentMatch.update({
          where: { id: nextMatch.id },
          data: {
            player1Id: updatedP1,
            player2Id: updatedP2,
            status: updatedP1 && updatedP2 && nextMatch.status === 'PENDING' ? 'READY' : nextMatch.status,
          },
        });
      }
    }

    // Check if the tournament itself just concluded
    if (match.stage === 'PLAYOFF' && match.nextMatchId === null && resolvedWinnerId) {
      const loserId = resolvedWinnerId === match.player1Id ? match.player2Id! : match.player1Id!;
      await tx.tournamentParticipant.update({ where: { id: resolvedWinnerId }, data: { finalRank: 1 } });
      await tx.tournamentParticipant.update({ where: { id: loserId }, data: { finalRank: 2 } });

      // Assign 3rd place to semifinalists who lost to the finalists
      const semifinalMatches = await tx.tournamentMatch.findMany({
        where: { tournamentId, nextMatchId: matchId, status: 'COMPLETED' },
      });
      for (const semi of semifinalMatches) {
        const semiLoser =
          semi.winnerId === semi.player1Id ? semi.player2Id : semi.player1Id;
        if (semiLoser) {
          await tx.tournamentParticipant.updateMany({
            where: { id: semiLoser, finalRank: null },
            data: { finalRank: 3 },
          });
        }
      }

      await tx.tournament.update({
        where: { id: tournamentId },
        data: { status: 'COMPLETED', endTime: new Date() },
      });
    } else if (match.stage === 'LEAGUE') {
      const remaining = await tx.tournamentMatch.count({
        where: { tournamentId, stage: 'LEAGUE', status: { not: 'COMPLETED' } },
      });
      if (remaining === 0) {
        const fullTournament = await tx.tournament.findUniqueOrThrow({
          where: { id: tournamentId },
          include: tournamentDetailInclude,
        });
        const standings = computeStandings(
          fullTournament.participants,
          fullTournament.matches.filter((m) => m.stage === 'LEAGUE')
        );
        for (let i = 0; i < standings.length; i += 1) {
          await tx.tournamentParticipant.update({
            where: { id: standings[i]!.participantId },
            data: { finalRank: i + 1 },
          });
        }
        await tx.tournament.update({
          where: { id: tournamentId },
          data: { status: 'COMPLETED', endTime: new Date() },
        });
      }
    }

    return tx.tournament.findUniqueOrThrow({
      where: { id: tournamentId },
      include: tournamentDetailInclude,
    });
  });

  const updatedMatch = detail.matches.find((m) => m.id === matchId) ?? null;
  return { ok: true, value: { match: updatedMatch, ...buildTournamentDetailPayload(detail) } } as const;
}

export async function recordMatchResult(
  tournamentId: string,
  matchId: string,
  actor: TournamentActor,
  input: RecordMatchResultInput
) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    select: { id: true, organizerId: true },
  });

  if (!tournament) {
    return { ok: false, status: 404, error: 'Tournament not found.' } as const;
  }
  if (tournament.organizerId !== actor.id && actor.role !== 'ADMIN') {
    return {
      ok: false,
      status: 403,
      error: 'Only the tournament organizer or an admin can record match results.',
    } as const;
  }

  return applyMatchResult(tournamentId, matchId, input);
}
