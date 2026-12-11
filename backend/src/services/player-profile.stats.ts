import {
  resolveTournamentMatchOutcome,
  toSessionMatchEntry,
  toStandaloneTournamentMatchEntry,
  type ProfileSessionParticipation,
  type ProfileTournamentMatch,
  type ProfileTournamentParticipation,
  type UnifiedMatchEntry,
} from './player-profile.mappers.js';

function roundOneDecimal(value: number): number {
  return Number(value.toFixed(1));
}

function buildTournamentCareerStats(
  userId: string,
  tournamentParticipations: ProfileTournamentParticipation[],
  completedTournamentMatches: ProfileTournamentMatch[]
) {
  let matchWins = 0;
  let matchDraws = 0;
  let matchLosses = 0;

  for (const tm of completedTournamentMatches) {
    if (!tm.player1 || !tm.player2) continue;
    const myPartId = tm.player1.userId === userId ? tm.player1.id : tm.player2.id;
    const outcome = resolveTournamentMatchOutcome(tm, myPartId);
    if (outcome === 'WIN') matchWins += 1;
    else if (outcome === 'DRAW') matchDraws += 1;
    else matchLosses += 1;
  }

  const matchesPlayed = matchWins + matchDraws + matchLosses;
  return {
    tournamentsEntered: tournamentParticipations.length,
    tournamentsCompleted: tournamentParticipations.filter(
      (tp) => tp.tournament.status === 'COMPLETED'
    ).length,
    championships: tournamentParticipations.filter((tp) => tp.finalRank === 1).length,
    podiumFinishes: tournamentParticipations.filter(
      (tp) => tp.finalRank !== null && tp.finalRank <= 3
    ).length,
    matchesPlayed,
    matchWins,
    matchDraws,
    matchLosses,
    winRatePercent: matchesPlayed > 0 ? roundOneDecimal((matchWins / matchesPlayed) * 100) : 0,
    recentTournaments: tournamentParticipations.slice(0, 8).map((tp) => ({
      tournamentId: tp.tournament.id,
      title: tp.tournament.title,
      format: tp.tournament.format,
      status: tp.tournament.status,
      finalRank: tp.finalRank,
      seed: tp.seed,
      startTime: tp.tournament.startTime.toISOString(),
      game: tp.tournament.game,
    })),
  };
}

/**
 * Aggregates deduplicated lifetime stats, most-played games, frequent fellow players,
 * recent matches, and tournament career metrics for a player profile.
 */
export function buildPlayerProfileAnalytics(
  userId: string,
  sessionParticipations: ProfileSessionParticipation[],
  tournamentParticipations: ProfileTournamentParticipation[],
  completedTournamentMatches: ProfileTournamentMatch[]
) {
  const completedSessionIds = new Set(sessionParticipations.map((p) => p.sessionId));
  const unifiedMatches: UnifiedMatchEntry[] = sessionParticipations.map((p) =>
    toSessionMatchEntry(userId, p)
  );

  for (const tm of completedTournamentMatches) {
    if (tm.sessionId && completedSessionIds.has(tm.sessionId)) continue;
    const entry = toStandaloneTournamentMatchEntry(userId, tm);
    if (entry) unifiedMatches.push(entry);
  }

  unifiedMatches.sort((a, b) => new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime());

  let wins = 0;
  let draws = 0;
  let losses = 0;
  let totalPlaytimeMinutes = 0;
  let scoreSum = 0;
  let scoredCount = 0;
  let highestScore: number | null = null;

  const gameMap = new Map<
    string,
    {
      gameId: string;
      title: string;
      category: string | null;
      imageUrl: string | null;
      matchesPlayed: number;
      wins: number;
      draws: number;
      losses: number;
      totalPlaytimeMinutes: number;
      bestScore: number | null;
      lastPlayedAt: string;
    }
  >();

  const peerMap = new Map<
    string,
    {
      userId: string;
      username: string;
      avatarUrl: string | null;
      matchesTogether: number;
      myWins: number;
      theirWins: number;
    }
  >();

  for (const m of unifiedMatches) {
    if (m.outcome === 'WIN') wins += 1;
    else if (m.outcome === 'DRAW') draws += 1;
    else losses += 1;

    totalPlaytimeMinutes += m.durationMinutes ?? 0;

    if (typeof m.myScore === 'number') {
      scoreSum += m.myScore;
      scoredCount += 1;
      if (highestScore === null || m.myScore > highestScore) {
        highestScore = m.myScore;
      }
    }

    const existingGame = gameMap.get(m.game.id) ?? {
      gameId: m.game.id,
      title: m.game.title,
      category: m.game.category,
      imageUrl: m.game.imageUrl,
      matchesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      totalPlaytimeMinutes: 0,
      bestScore: null,
      lastPlayedAt: m.playedAt,
    };

    existingGame.matchesPlayed += 1;
    if (m.outcome === 'WIN') existingGame.wins += 1;
    else if (m.outcome === 'DRAW') existingGame.draws += 1;
    else existingGame.losses += 1;
    existingGame.totalPlaytimeMinutes += m.durationMinutes ?? 0;
    if (typeof m.myScore === 'number') {
      existingGame.bestScore =
        existingGame.bestScore === null ? m.myScore : Math.max(existingGame.bestScore, m.myScore);
    }
    if (new Date(m.playedAt).getTime() > new Date(existingGame.lastPlayedAt).getTime()) {
      existingGame.lastPlayedAt = m.playedAt;
    }
    gameMap.set(m.game.id, existingGame);

    for (const opp of m.opponents) {
      const peer = peerMap.get(opp.userId) ?? {
        userId: opp.userId,
        username: opp.username,
        avatarUrl: opp.avatarUrl,
        matchesTogether: 0,
        myWins: 0,
        theirWins: 0,
      };
      peer.matchesTogether += 1;
      if (m.outcome === 'WIN') peer.myWins += 1;
      if (opp.isWinner) peer.theirWins += 1;
      peerMap.set(opp.userId, peer);
    }
  }

  const totalMatches = unifiedMatches.length;
  const mostPlayedGames = Array.from(gameMap.values())
    .sort((a, b) => b.matchesPlayed - a.matchesPlayed || b.wins - a.wins || a.title.localeCompare(b.title))
    .slice(0, 10)
    .map((g) => ({
      ...g,
      winRatePercent: roundOneDecimal((g.wins / g.matchesPlayed) * 100),
    }));

  const frequentPlayers = Array.from(peerMap.values())
    .sort((a, b) => b.matchesTogether - a.matchesTogether || b.myWins - a.myWins || a.username.localeCompare(b.username))
    .slice(0, 8);

  return {
    overallStats: {
      totalMatches,
      wins,
      draws,
      losses,
      winRatePercent: totalMatches > 0 ? roundOneDecimal((wins / totalMatches) * 100) : 0,
      totalPlaytimeMinutes,
      totalPlaytimeHours: roundOneDecimal(totalPlaytimeMinutes / 60),
      uniqueGamesPlayed: gameMap.size,
      highestScore,
      averageScore: scoredCount > 0 ? roundOneDecimal(scoreSum / scoredCount) : null,
    },
    mostPlayedGames,
    frequentPlayers,
    recentMatches: unifiedMatches.slice(0, 15),
    tournamentStats: buildTournamentCareerStats(
      userId,
      tournamentParticipations,
      completedTournamentMatches
    ),
  };
}
