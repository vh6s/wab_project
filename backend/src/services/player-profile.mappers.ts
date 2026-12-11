import type { Prisma } from '@prisma/client';

export type MatchOutcome = 'WIN' | 'DRAW' | 'LOSS';

export const profileSessionParticipationInclude = {
  session: {
    include: {
      game: {
        select: {
          id: true,
          title: true,
          category: true,
          imageUrl: true,
          playTimeMinutes: true,
        },
      },
      tournamentMatch: {
        select: {
          tournamentId: true,
        },
      },
      participants: {
        where: { status: 'JOINED' },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              avatarUrl: true,
            },
          },
        },
        orderBy: [{ isWinner: 'desc' }, { score: 'desc' }],
      },
    },
  },
} satisfies Prisma.SessionParticipantInclude;

export const profileTournamentParticipationInclude = {
  tournament: {
    select: {
      id: true,
      title: true,
      format: true,
      status: true,
      startTime: true,
      game: {
        select: {
          id: true,
          title: true,
          imageUrl: true,
        },
      },
    },
  },
} satisfies Prisma.TournamentParticipantInclude;

export const profileTournamentMatchInclude = {
  tournament: {
    select: {
      id: true,
      title: true,
      game: {
        select: {
          id: true,
          title: true,
          category: true,
          imageUrl: true,
          playTimeMinutes: true,
        },
      },
    },
  },
  player1: {
    select: {
      id: true,
      userId: true,
      user: { select: { id: true, username: true, avatarUrl: true } },
    },
  },
  player2: {
    select: {
      id: true,
      userId: true,
      user: { select: { id: true, username: true, avatarUrl: true } },
    },
  },
} satisfies Prisma.TournamentMatchInclude;

export type ProfileSessionParticipation = Prisma.SessionParticipantGetPayload<{
  include: typeof profileSessionParticipationInclude;
}>;
export type ProfileTournamentParticipation = Prisma.TournamentParticipantGetPayload<{
  include: typeof profileTournamentParticipationInclude;
}>;
export type ProfileTournamentMatch = Prisma.TournamentMatchGetPayload<{
  include: typeof profileTournamentMatchInclude;
}>;

export interface UnifiedMatchEntry {
  id: string;
  source: 'SESSION' | 'TOURNAMENT';
  sessionId: string | null;
  tournamentId: string | null;
  title: string;
  game: {
    id: string;
    title: string;
    category: string | null;
    imageUrl: string | null;
  };
  outcome: MatchOutcome;
  myScore: number | null;
  durationMinutes: number | null;
  playedAt: string;
  opponents: Array<{
    userId: string;
    username: string;
    avatarUrl: string | null;
    score: number | null;
    isWinner: boolean;
  }>;
}

function resolveSessionDurationMinutes(
  startTime: Date,
  endTime: Date | null,
  fallbackMinutes: number | null
): number | null {
  if (endTime) {
    const diff = Math.round((endTime.getTime() - startTime.getTime()) / 60000);
    if (diff > 0 && diff < 1440) {
      return diff;
    }
  }
  return fallbackMinutes;
}

/**
 * Resolves the player's outcome in a completed tournament match.
 */
export function resolveTournamentMatchOutcome(
  match: ProfileTournamentMatch,
  myParticipantId: string
): MatchOutcome {
  if (match.isDraw || !match.winnerId) return 'DRAW';
  return match.winnerId === myParticipantId ? 'WIN' : 'LOSS';
}

/**
 * Normalizes a completed `GameSession` participation into a unified match entry.
 */
export function toSessionMatchEntry(
  userId: string,
  participation: ProfileSessionParticipation
): UnifiedMatchEntry {
  const s = participation.session;
  const anyWinner = s.participants.some((p) => p.isWinner);
  const outcome: MatchOutcome = participation.isWinner ? 'WIN' : anyWinner ? 'LOSS' : 'DRAW';

  return {
    id: `session-${s.id}`,
    source: 'SESSION',
    sessionId: s.id,
    tournamentId: s.tournamentMatch?.tournamentId ?? null,
    title: s.title,
    game: {
      id: s.game.id,
      title: s.game.title,
      category: s.game.category,
      imageUrl: s.game.imageUrl,
    },
    outcome,
    myScore: participation.score ?? null,
    durationMinutes: resolveSessionDurationMinutes(s.startTime, s.endTime, s.game.playTimeMinutes),
    playedAt: (s.endTime ?? s.startTime).toISOString(),
    opponents: s.participants
      .filter((p) => p.user.id !== userId)
      .map((p) => ({
        userId: p.user.id,
        username: p.user.username,
        avatarUrl: p.user.avatarUrl,
        score: p.score ?? null,
        isWinner: p.isWinner,
      })),
  };
}

/**
 * Normalizes a standalone completed `TournamentMatch` (without a linked `GameSession`)
 * into a unified match entry.
 */
export function toStandaloneTournamentMatchEntry(
  userId: string,
  match: ProfileTournamentMatch
): UnifiedMatchEntry | null {
  if (!match.player1 || !match.player2) return null;
  const isPlayer1 = match.player1.userId === userId;
  const myPart = isPlayer1 ? match.player1 : match.player2;
  const oppPart = isPlayer1 ? match.player2 : match.player1;
  if (myPart.userId !== userId) return null;

  const outcome = resolveTournamentMatchOutcome(match, myPart.id);
  const oppWon = !match.isDraw && match.winnerId === oppPart.id;

  return {
    id: `tournament-${match.id}`,
    source: 'TOURNAMENT',
    sessionId: null,
    tournamentId: match.tournament.id,
    title: `${match.tournament.title} – Kolo ${match.roundNumber}`,
    game: {
      id: match.tournament.game.id,
      title: match.tournament.game.title,
      category: match.tournament.game.category,
      imageUrl: match.tournament.game.imageUrl,
    },
    outcome,
    myScore: isPlayer1 ? match.player1Score : match.player2Score,
    durationMinutes: match.tournament.game.playTimeMinutes,
    playedAt: (match.completedAt ?? match.updatedAt).toISOString(),
    opponents: [
      {
        userId: oppPart.user.id,
        username: oppPart.user.username,
        avatarUrl: oppPart.user.avatarUrl,
        score: isPlayer1 ? match.player2Score : match.player1Score,
        isWinner: oppWon,
      },
    ],
  };
}
