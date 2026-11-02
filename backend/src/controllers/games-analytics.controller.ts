import type { Request, Response } from 'express';
import { prisma } from '../db.js';

/**
 * Calculates global platform-wide statistics on most played board games,
 * active player metrics, playtime averages, and popular categories.
 */
export async function getGlobalGamesAnalytics(_req: Request, res: Response): Promise<void> {
  // 1. Fetch total count of games in the catalog
  const totalGamesCatalog = await prisma.game.count();

  // 2. Fetch all gaming sessions with participants and game details
  const allSessions = await prisma.gameSession.findMany({
    include: {
      game: {
        select: {
          id: true,
          title: true,
          category: true,
          imageUrl: true,
          playTimeMinutes: true,
          minPlayers: true,
          maxPlayers: true,
        },
      },
      participants: {
        select: {
          userId: true,
          isWinner: true,
          score: true,
        },
      },
    },
  });

  const totalSessionsCount = allSessions.length;
  const completedSessions = allSessions.filter((s) => s.status === 'COMPLETED');
  const activeSessions = allSessions.filter((s) => s.status === 'IN_PROGRESS' || s.status === 'OPEN');

  // Set of all unique players across the entire platform
  const globalUniquePlayers = new Set<string>();
  allSessions.forEach((s) => {
    s.participants.forEach((p) => globalUniquePlayers.add(p.userId));
  });

  // Calculate platform-wide playtime
  let platformTotalPlaytimeMinutes = 0;
  for (const s of completedSessions) {
    if (s.endTime && s.startTime) {
      const duration = Math.round(
        (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / (1000 * 60)
      );
      if (duration > 0 && duration < 1440) {
        platformTotalPlaytimeMinutes += duration;
      } else if (s.game.playTimeMinutes) {
        platformTotalPlaytimeMinutes += s.game.playTimeMinutes;
      }
    } else if (s.game.playTimeMinutes) {
      platformTotalPlaytimeMinutes += s.game.playTimeMinutes;
    }
  }

  // Aggregate stats per game
  interface GameAggregate {
    gameId: string;
    title: string;
    category: string | null;
    imageUrl: string | null;
    estimatedPlaytimeMinutes: number | null;
    minPlayers: number;
    maxPlayers: number;
    totalSessions: number;
    completedMatches: number;
    activeSessions: number;
    uniquePlayerIds: Set<string>;
    totalPlayerSpotsCount: number;
    recordedPlaytimesMinutes: number[];
  }

  const gamesMap = new Map<string, GameAggregate>();

  for (const s of allSessions) {
    const gId = s.gameId;
    if (!gamesMap.has(gId)) {
      gamesMap.set(gId, {
        gameId: gId,
        title: s.game.title,
        category: s.game.category,
        imageUrl: s.game.imageUrl,
        estimatedPlaytimeMinutes: s.game.playTimeMinutes,
        minPlayers: s.game.minPlayers,
        maxPlayers: s.game.maxPlayers,
        totalSessions: 0,
        completedMatches: 0,
        activeSessions: 0,
        uniquePlayerIds: new Set<string>(),
        totalPlayerSpotsCount: 0,
        recordedPlaytimesMinutes: [],
      });
    }

    const agg = gamesMap.get(gId)!;
    agg.totalSessions += 1;
    if (s.status === 'COMPLETED') agg.completedMatches += 1;
    if (s.status === 'IN_PROGRESS' || s.status === 'OPEN') agg.activeSessions += 1;

    agg.totalPlayerSpotsCount += s.participants.length;
    s.participants.forEach((p) => agg.uniquePlayerIds.add(p.userId));

    if (s.status === 'COMPLETED' && s.endTime && s.startTime) {
      const duration = Math.round(
        (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / (1000 * 60)
      );
      if (duration > 0 && duration < 1440) {
        agg.recordedPlaytimesMinutes.push(duration);
      }
    }
  }

  // Format aggregated list
  const aggregatedGamesList = Array.from(gamesMap.values()).map((agg) => {
    const uniquePlayersCount = agg.uniquePlayerIds.size;
    const averagePlayersPerSession =
      agg.totalSessions > 0
        ? Number((agg.totalPlayerSpotsCount / agg.totalSessions).toFixed(1))
        : 0;

    let averagePlaytimeMinutes: number | null = null;
    let totalMinutesPlayed = 0;

    if (agg.recordedPlaytimesMinutes.length > 0) {
      const sum = agg.recordedPlaytimesMinutes.reduce((a, b) => a + b, 0);
      averagePlaytimeMinutes = Math.round(sum / agg.recordedPlaytimesMinutes.length);
      totalMinutesPlayed = sum;
    } else if (agg.estimatedPlaytimeMinutes) {
      averagePlaytimeMinutes = agg.estimatedPlaytimeMinutes;
      totalMinutesPlayed = agg.completedMatches * agg.estimatedPlaytimeMinutes;
    }

    return {
      gameId: agg.gameId,
      title: agg.title,
      category: agg.category || 'Uncategorized',
      imageUrl: agg.imageUrl,
      totalSessions: agg.totalSessions,
      completedMatches: agg.completedMatches,
      activeSessions: agg.activeSessions,
      uniquePlayersCount,
      averagePlayersPerSession,
      averagePlaytimeMinutes,
      estimatedPlaytimeMinutes: agg.estimatedPlaytimeMinutes,
      totalMinutesPlayed,
      totalHoursPlayed: Number((totalMinutesPlayed / 60).toFixed(1)),
    };
  });

  // Top Most Played Games (by total sessions created and played)
  const mostPlayedGames = [...aggregatedGamesList]
    .sort((a, b) => b.totalSessions - a.totalSessions || b.uniquePlayersCount - a.uniquePlayersCount)
    .slice(0, 10);

  // Top Most Popular Games (by unique player count)
  const mostPopularGamesByPlayers = [...aggregatedGamesList]
    .sort((a, b) => b.uniquePlayersCount - a.uniquePlayersCount || b.totalSessions - a.totalSessions)
    .slice(0, 10);

  // Trending / Currently Active Games
  const trendingGames = [...aggregatedGamesList]
    .filter((g) => g.activeSessions > 0)
    .sort((a, b) => b.activeSessions - a.activeSessions)
    .slice(0, 10);

  // Aggregate Category Breakdown
  const categoryMap = new Map<string, { totalSessions: number; uniquePlayerIds: Set<string>; gamesCount: number }>();
  for (const s of allSessions) {
    const cat = s.game.category || 'Uncategorized';
    if (!categoryMap.has(cat)) {
      categoryMap.set(cat, { totalSessions: 0, uniquePlayerIds: new Set<string>(), gamesCount: 0 });
    }
    const cData = categoryMap.get(cat)!;
    cData.totalSessions += 1;
    s.participants.forEach((p) => cData.uniquePlayerIds.add(p.userId));
  }

  // Count catalog games per category using SQL groupBy
  const categoryGroups = await prisma.game.groupBy({
    by: ['category'],
    _count: { _all: true },
  });
  for (const cg of categoryGroups) {
    const cat = cg.category || 'Uncategorized';
    if (!categoryMap.has(cat)) {
      categoryMap.set(cat, { totalSessions: 0, uniquePlayerIds: new Set<string>(), gamesCount: cg._count._all });
    } else {
      categoryMap.get(cat)!.gamesCount = cg._count._all;
    }
  }

  const categoryBreakdown = Array.from(categoryMap.entries()).map(([category, data]) => ({
    category,
    gamesCount: data.gamesCount,
    totalSessions: data.totalSessions,
    uniquePlayersCount: data.uniquePlayerIds.size,
  })).sort((a, b) => b.totalSessions - a.totalSessions);

  res.json({
    summary: {
      totalGamesCatalog,
      totalSessionsCount,
      completedMatchesCount: completedSessions.length,
      activeSessionsCount: activeSessions.length,
      uniquePlayersCount: globalUniquePlayers.size,
      platformTotalPlaytimeMinutes,
      platformTotalPlaytimeHours: Number((platformTotalPlaytimeMinutes / 60).toFixed(1)),
    },
    mostPlayedGames,
    mostPopularGamesByPlayers,
    trendingGames,
    categoryBreakdown,
  });
}

/**
 * Retrieves deep-dive analytics and metrics for a specific board game by its UUID.
 */
export async function getGameStatisticsById(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  if (!id || typeof id !== 'string') {
    res.status(400).json({ error: 'A valid Board Game ID is required.' });
    return;
  }

  const game = await prisma.game.findUnique({
    where: { id },
    include: {
      plugins: {
        where: { status: 'APPROVED' },
        select: { id: true, name: true, version: true },
      },
    },
  });

  if (!game) {
    res.status(404).json({ error: 'Board game not found.' });
    return;
  }

  // Fetch all sessions for this game
  const sessions = await prisma.gameSession.findMany({
    where: { gameId: id },
    include: {
      participants: {
        include: {
          user: {
            select: {
              id: true,
              username: true,
              avatarUrl: true,
            },
          },
        },
      },
    },
    orderBy: {
      startTime: 'desc',
    },
  });

  const totalSessions = sessions.length;
  const completedSessions = sessions.filter((s) => s.status === 'COMPLETED');
  const activeSessions = sessions.filter((s) => s.status === 'IN_PROGRESS' || s.status === 'OPEN');
  const cancelledSessions = sessions.filter((s) => s.status === 'CANCELLED');

  const onlineCount = sessions.filter((s) => s.locationType === 'ONLINE').length;
  const offlineCount = sessions.filter((s) => s.locationType === 'OFFLINE').length;

  // Unique players and player count distribution
  const uniquePlayersMap = new Map<string, { id: string; username: string; avatarUrl: string | null }>();
  const playerCountDistribution: Record<string, number> = {};
  let totalSpots = 0;

  // Win and scoring tracking
  const playerWinMap = new Map<string, { id: string; username: string; avatarUrl: string | null; wins: number; matchesPlayed: number; totalScore: number }>();

  // Recorded durations
  const recordedDurationsMinutes: number[] = [];

  for (const s of sessions) {
    const pCount = s.participants.length;
    totalSpots += pCount;
    playerCountDistribution[`${pCount}_players`] = (playerCountDistribution[`${pCount}_players`] || 0) + 1;

    for (const p of s.participants) {
      uniquePlayersMap.set(p.userId, p.user);

      if (!playerWinMap.has(p.userId)) {
        playerWinMap.set(p.userId, {
          id: p.user.id,
          username: p.user.username,
          avatarUrl: p.user.avatarUrl,
          wins: 0,
          matchesPlayed: 0,
          totalScore: 0,
        });
      }

      const playerStat = playerWinMap.get(p.userId)!;
      playerStat.matchesPlayed += 1;
      if (p.isWinner) playerStat.wins += 1;
      if (typeof p.score === 'number') playerStat.totalScore += p.score;
    }

    if (s.status === 'COMPLETED' && s.startTime && s.endTime) {
      const dur = Math.round(
        (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / (1000 * 60)
      );
      if (dur > 0 && dur < 1440) {
        recordedDurationsMinutes.push(dur);
      }
    }
  }

  // Playtime calculations
  let averageActualDurationMinutes: number | null = null;
  let totalMinutesPlayed = 0;

  if (recordedDurationsMinutes.length > 0) {
    const sum = recordedDurationsMinutes.reduce((a, b) => a + b, 0);
    averageActualDurationMinutes = Math.round(sum / recordedDurationsMinutes.length);
    totalMinutesPlayed = sum;
  } else if (game.playTimeMinutes) {
    totalMinutesPlayed = completedSessions.length * game.playTimeMinutes;
    averageActualDurationMinutes = game.playTimeMinutes;
  }

  // Top Winners (Hall of Fame)
  const topWinners = Array.from(playerWinMap.values())
    .map((p) => ({
      userId: p.id,
      username: p.username,
      avatarUrl: p.avatarUrl,
      wins: p.wins,
      matchesPlayed: p.matchesPlayed,
      winRatePercent: p.matchesPlayed > 0 ? Number(((p.wins / p.matchesPlayed) * 100).toFixed(1)) : 0,
      averageScore: p.matchesPlayed > 0 ? Number((p.totalScore / p.matchesPlayed).toFixed(1)) : null,
    }))
    .filter((p) => p.wins > 0 || p.matchesPlayed >= 2)
    .sort((a, b) => b.wins - a.wins || b.winRatePercent - a.winRatePercent)
    .slice(0, 5);

  const averagePlayersPerSession =
    totalSessions > 0 ? Number((totalSpots / totalSessions).toFixed(1)) : 0;

  // Comparison between actual playtime vs declared playtime on the box
  let durationDifferencePercent: number | null = null;
  if (averageActualDurationMinutes && game.playTimeMinutes && game.playTimeMinutes > 0) {
    durationDifferencePercent = Number(
      (((averageActualDurationMinutes - game.playTimeMinutes) / game.playTimeMinutes) * 100).toFixed(1)
    );
  }

  res.json({
    game: {
      id: game.id,
      title: game.title,
      category: game.category,
      imageUrl: game.imageUrl,
      minPlayers: game.minPlayers,
      maxPlayers: game.maxPlayers,
      estimatedPlaytimeMinutes: game.playTimeMinutes,
      minAge: game.minAge,
      approvedPluginsCount: game.plugins.length,
      approvedPlugins: game.plugins,
    },
    sessionMetrics: {
      totalSessions,
      completedMatches: completedSessions.length,
      activeSessions: activeSessions.length,
      cancelledSessions: cancelledSessions.length,
      onlineSessionsCount: onlineCount,
      offlineSessionsCount: offlineCount,
    },
    playerMetrics: {
      uniquePlayersCount: uniquePlayersMap.size,
      averagePlayersPerSession,
      playerCountDistribution,
    },
    playtimeMetrics: {
      totalPlaytimeMinutes: totalMinutesPlayed,
      totalPlaytimeHours: Number((totalMinutesPlayed / 60).toFixed(1)),
      averageActualDurationMinutes,
      estimatedPlaytimeMinutes: game.playTimeMinutes,
      durationDifferencePercent, // e.g. +12.5% means games take slightly longer than estimated
    },
    hallOfFame: topWinners,
  });
}

