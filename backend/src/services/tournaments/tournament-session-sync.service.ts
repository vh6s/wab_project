import { Prisma } from '@prisma/client';
import { prisma } from '../../db.js';
import { generateInviteCode } from '../../controllers/sessions/sessions-crud.controller.js';
import { applyMatchResult } from './tournament-matches.service.js';
import type { TournamentActor } from './tournaments.service.js';

/**
 * Opens (or returns the already linked) `GameSession` table for a tournament match,
 * seating both participants automatically (`player1` as HOST, `player2` as PLAYER).
 */
export async function createOrGetSessionForMatch(
  tournamentId: string,
  matchId: string,
  actor: TournamentActor
) {
  const match = await prisma.tournamentMatch.findUnique({
    where: { id: matchId },
    include: {
      tournament: {
        include: {
          plugin: { select: { id: true, defaultState: true } },
        },
      },
      player1: true,
      player2: true,
      session: {
        include: {
          game: true,
          participants: {
            include: { user: { select: { id: true, username: true, avatarUrl: true } } },
          },
        },
      },
    },
  });

  if (!match || match.tournamentId !== tournamentId) {
    return { ok: false, status: 404, error: 'Tournament match not found.' } as const;
  }

  const isOrganizer = match.tournament.organizerId === actor.id || actor.role === 'ADMIN';
  const isPlayerInMatch =
    match.player1?.userId === actor.id || match.player2?.userId === actor.id;

  if (!isOrganizer && !isPlayerInMatch) {
    return {
      ok: false,
      status: 403,
      error: 'Only match participants or the tournament organizer can open a gaming table.',
    } as const;
  }

  if (match.session) {
    return { ok: true, value: { session: match.session, alreadyExisted: true } } as const;
  }

  if (!match.player1 || !match.player2) {
    return {
      ok: false,
      status: 400,
      error: 'Both opponents must be determined before opening a gaming table.',
    } as const;
  }

  if (match.status === 'COMPLETED' || match.status === 'BYE') {
    return { ok: false, status: 400, error: 'This tournament match has already concluded.' } as const;
  }

  let inviteCode = generateInviteCode();
  let collision = await prisma.gameSession.findUnique({ where: { inviteCode }, select: { id: true } });
  while (collision) {
    inviteCode = generateInviteCode();
    collision = await prisma.gameSession.findUnique({ where: { inviteCode }, select: { id: true } });
  }

  const initialGameState: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput =
    match.tournament.plugin?.defaultState
      ? (match.tournament.plugin.defaultState as Prisma.InputJsonValue)
      : Prisma.JsonNull;

  const session = await prisma.$transaction(async (tx) => {
    const createdSession = await tx.gameSession.create({
      data: {
        title: `${match.tournament.title} – Kolo ${match.roundNumber}`,
        description: `Turnajový zápas`,
        gameId: match.tournament.gameId,
        pluginId: match.tournament.pluginId,
        hostId: match.player1!.userId,
        inviteCode,
        startTime: new Date(),
        locationType: match.tournament.locationType,
        location: match.tournament.location,
        minPlayers: 2,
        maxPlayers: 2,
        isPublic: false,
        status: 'FULL',
        gameState: initialGameState,
        participants: {
          create: [
            { userId: match.player1!.userId, role: 'HOST', status: 'JOINED' },
            { userId: match.player2!.userId, role: 'PLAYER', status: 'JOINED' },
          ],
        },
      },
      include: {
        game: true,
        participants: {
          include: { user: { select: { id: true, username: true, avatarUrl: true } } },
        },
      },
    });

    await tx.tournamentMatch.update({
      where: { id: matchId },
      data: {
        sessionId: createdSession.id,
        status: 'IN_PROGRESS',
      },
    });

    return createdSession;
  });

  return { ok: true, value: { session, alreadyExisted: false } } as const;
}

/**
 * Automatically propagates results from a finished `GameSession` back into
 * its linked `TournamentMatch` (if any).
 */
export async function syncTournamentMatchFromSession(
  sessionId: string,
  results: Array<{ userId: string; score?: number | null | undefined; isWinner?: boolean | undefined }>
): Promise<void> {
  const match = await prisma.tournamentMatch.findUnique({
    where: { sessionId },
    include: { player1: true, player2: true },
  });

  if (!match || match.status === 'COMPLETED' || !match.player1 || !match.player2) {
    return;
  }

  const p1Res = results.find((r) => r.userId === match.player1!.userId);
  const p2Res = results.find((r) => r.userId === match.player2!.userId);
  const player1Score = p1Res?.score ?? 0;
  const player2Score = p2Res?.score ?? 0;

  let winnerId: string | null = null;
  let isDraw = false;

  if (p1Res?.isWinner && !p2Res?.isWinner) {
    winnerId = match.player1.id;
  } else if (p2Res?.isWinner && !p1Res?.isWinner) {
    winnerId = match.player2.id;
  } else if (player1Score > player2Score) {
    winnerId = match.player1.id;
  } else if (player2Score > player1Score) {
    winnerId = match.player2.id;
  } else if (match.stage !== 'PLAYOFF') {
    isDraw = true;
  }

  if (isDraw || winnerId) {
    await applyMatchResult(match.tournamentId, match.id, {
      player1Score,
      player2Score,
      winnerId,
      isDraw,
    });
  }
}
