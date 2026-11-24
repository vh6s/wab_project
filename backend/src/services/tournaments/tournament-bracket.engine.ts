import type { TournamentMatchStage, TournamentMatchStatus } from '@prisma/client';

export interface GeneratedBracketMatch {
  tempIndex: number;
  stage: TournamentMatchStage;
  roundNumber: number;
  matchOrder: number;
  player1Id: string | null;
  player2Id: string | null;
  winnerId: string | null;
  status: TournamentMatchStatus;
  nextMatchTempIndex: number | null;
  nextMatchSlot: 1 | 2 | null;
}

export interface GeneratedScheduleMatch {
  stage: TournamentMatchStage;
  groupName: string | null;
  roundNumber: number;
  matchOrder: number;
  player1Id: string;
  player2Id: string;
  status: TournamentMatchStatus;
}

export interface GroupAssignment {
  participantId: string;
  groupName: string;
}

export interface StandingParticipantInput {
  id: string;
  userId: string;
  seed: number | null;
  groupName: string | null;
  user: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
}

export interface StandingMatchInput {
  player1Id: string | null;
  player2Id: string | null;
  player1Score: number | null;
  player2Score: number | null;
  winnerId: string | null;
  isDraw: boolean;
  status: TournamentMatchStatus;
  groupName: string | null;
}

export interface TournamentStanding {
  participantId: string;
  userId: string;
  username: string;
  avatarUrl: string | null;
  groupName: string | null;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  scoreFor: number;
  scoreAgainst: number;
  scoreDiff: number;
}

/**
 * Generates standard tournament seeding slot order (e.g. for size 8: [0,7, 3,4, 1,6, 2,5])
 * so top seeds can only meet in the final round.
 */
function getStandardSeedOrder(bracketSize: number): number[] {
  let order = [0, 1];
  while (order.length < bracketSize) {
    const nextSize = order.length * 2;
    order = order.flatMap((seedIdx) => [seedIdx, nextSize - 1 - seedIdx]);
  }
  return order;
}

/**
 * Builds a complete Single Elimination bracket for >= 2 participants.
 * Automatically inserts BYE matches in Round 1 when the participant count
 * is not an exact power of 2 and promotes BYE winners into Round 2.
 */
export function generateSingleEliminationMatches(
  seededParticipantIds: string[],
  stage: TournamentMatchStage = 'PLAYOFF'
): GeneratedBracketMatch[] {
  const n = seededParticipantIds.length;
  if (n < 2) {
    throw new Error('At least 2 participants are required to generate a bracket.');
  }

  const totalRounds = Math.ceil(Math.log2(n));
  const bracketSize = 2 ** totalRounds;
  const seedOrder = getStandardSeedOrder(bracketSize);
  const matches: GeneratedBracketMatch[] = [];
  const roundIndices: number[][] = [];

  // Allocate skeleton matches from Round 1 up to the Final
  for (let round = 1; round <= totalRounds; round += 1) {
    const matchesInRound = bracketSize / 2 ** round;
    const currentRoundList: number[] = [];

    for (let order = 1; order <= matchesInRound; order += 1) {
      const tempIndex = matches.length;
      currentRoundList.push(tempIndex);
      matches.push({
        tempIndex,
        stage,
        roundNumber: round,
        matchOrder: order,
        player1Id: null,
        player2Id: null,
        winnerId: null,
        status: 'PENDING',
        nextMatchTempIndex: null,
        nextMatchSlot: null,
      });
    }

    roundIndices.push(currentRoundList);
  }

  // Link each match in Round r to its parent match in Round r + 1
  for (let r = 0; r < totalRounds - 1; r += 1) {
    const currentRound = roundIndices[r]!;
    const nextRound = roundIndices[r + 1]!;
    for (let i = 0; i < currentRound.length; i += 1) {
      const match = matches[currentRound[i]!]!;
      match.nextMatchTempIndex = nextRound[Math.floor(i / 2)]!;
      match.nextMatchSlot = i % 2 === 0 ? 1 : 2;
    }
  }

  // Populate Round 1 player slots and auto-resolve BYE matches
  const round1 = roundIndices[0]!;
  for (let i = 0; i < round1.length; i += 1) {
    const match = matches[round1[i]!]!;
    const p1 = seededParticipantIds[seedOrder[i * 2]!] ?? null;
    const p2 = seededParticipantIds[seedOrder[i * 2 + 1]!] ?? null;

    match.player1Id = p1;
    match.player2Id = p2;

    if (p1 && p2) {
      match.status = 'READY';
    } else if (p1 || p2) {
      const byeWinner = p1 ?? p2;
      match.status = 'BYE';
      match.winnerId = byeWinner;

      if (match.nextMatchTempIndex !== null && match.nextMatchSlot !== null) {
        const nextMatch = matches[match.nextMatchTempIndex]!;
        if (match.nextMatchSlot === 1) {
          nextMatch.player1Id = byeWinner;
        } else {
          nextMatch.player2Id = byeWinner;
        }
        if (nextMatch.player1Id && nextMatch.player2Id) {
          nextMatch.status = 'READY';
        }
      }
    }
  }

  return matches;
}

/**
 * Generates a full Round Robin (all-play-all) schedule using the Berger circle method.
 * Works cleanly for both even and odd participant counts.
 */
export function generateRoundRobinMatches(
  participantIds: string[],
  stage: 'LEAGUE' | 'GROUP',
  groupName: string | null = null
): GeneratedScheduleMatch[] {
  if (participantIds.length < 2) {
    throw new Error('At least 2 participants are required for a Round Robin schedule.');
  }

  const slots: Array<string | null> = [...participantIds];
  if (slots.length % 2 === 1) {
    slots.push(null);
  }

  const totalSlots = slots.length;
  const totalRounds = totalSlots - 1;
  const half = totalSlots / 2;
  const schedule: GeneratedScheduleMatch[] = [];

  for (let round = 1; round <= totalRounds; round += 1) {
    let matchOrder = 1;
    for (let i = 0; i < half; i += 1) {
      const p1 = slots[i];
      const p2 = slots[totalSlots - 1 - i];
      if (p1 && p2) {
        schedule.push({
          stage,
          groupName,
          roundNumber: round,
          matchOrder,
          player1Id: p1,
          player2Id: p2,
          status: 'READY',
        });
        matchOrder += 1;
      }
    }

    // Rotate all participants except index 0 clockwise
    const last = slots[totalSlots - 1] ?? null;
    for (let idx = totalSlots - 1; idx > 1; idx -= 1) {
      slots[idx] = slots[idx - 1] ?? null;
    }
    slots[1] = last;
  }

  return schedule;
}

/**
 * Distributes seeded participants evenly across N groups using snake seeding.
 */
export function assignParticipantsToGroups(
  participantIds: string[],
  groupCount: number
): GroupAssignment[] {
  const groupNames = Array.from({ length: groupCount }, (_, idx) => {
    return `Skupina ${String.fromCharCode(65 + idx)}`;
  });

  return participantIds.map((participantId, idx) => {
    const cycle = Math.floor(idx / groupCount);
    const offset = idx % groupCount;
    const groupIdx = cycle % 2 === 0 ? offset : groupCount - 1 - offset;
    return {
      participantId,
      groupName: groupNames[groupIdx]!,
    };
  });
}

/**
 * Dynamically computes league or group standings from completed matches (Win = 3, Draw = 1, Loss = 0).
 */
export function computeStandings(
  participants: StandingParticipantInput[],
  matches: StandingMatchInput[],
  filterGroupName?: string
): TournamentStanding[] {
  const scopedParticipants = filterGroupName
    ? participants.filter((p) => p.groupName === filterGroupName)
    : participants;

  const seedMap = new Map<string, number>();
  const rows = new Map<string, TournamentStanding>();

  for (const p of scopedParticipants) {
    seedMap.set(p.id, p.seed ?? 9999);
    rows.set(p.id, {
      participantId: p.id,
      userId: p.userId,
      username: p.user.username,
      avatarUrl: p.user.avatarUrl,
      groupName: p.groupName,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      points: 0,
      scoreFor: 0,
      scoreAgainst: 0,
      scoreDiff: 0,
    });
  }

  for (const match of matches) {
    if (match.status !== 'COMPLETED') continue;
    if (filterGroupName && match.groupName !== filterGroupName) continue;
    if (!match.player1Id || !match.player2Id) continue;

    const row1 = rows.get(match.player1Id);
    const row2 = rows.get(match.player2Id);
    if (!row1 || !row2) continue;

    row1.played += 1;
    row2.played += 1;

    const s1 = match.player1Score ?? 0;
    const s2 = match.player2Score ?? 0;
    row1.scoreFor += s1;
    row1.scoreAgainst += s2;
    row1.scoreDiff = row1.scoreFor - row1.scoreAgainst;

    row2.scoreFor += s2;
    row2.scoreAgainst += s1;
    row2.scoreDiff = row2.scoreFor - row2.scoreAgainst;

    if (match.isDraw || !match.winnerId) {
      row1.draws += 1;
      row2.draws += 1;
      row1.points += 1;
      row2.points += 1;
    } else if (match.winnerId === match.player1Id) {
      row1.wins += 1;
      row1.points += 3;
      row2.losses += 1;
    } else if (match.winnerId === match.player2Id) {
      row2.wins += 1;
      row2.points += 3;
      row1.losses += 1;
    }
  }

  return Array.from(rows.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.scoreDiff !== a.scoreDiff) return b.scoreDiff - a.scoreDiff;
    if (b.scoreFor !== a.scoreFor) return b.scoreFor - a.scoreFor;
    return (seedMap.get(a.participantId) ?? 9999) - (seedMap.get(b.participantId) ?? 9999);
  });
}

/**
 * Selects top N advancers from each group ordered tier-by-tier so cross-group pairings
 * (e.g. 1A vs 2B, 1B vs 2A) align cleanly with `getStandardSeedOrder`.
 */
export function selectPlayoffAdvancers(
  groupStandings: Record<string, TournamentStanding[]>,
  advancingPerGroup: number
): string[] {
  const groupNames = Object.keys(groupStandings).sort((a, b) => a.localeCompare(b));
  const seededAdvancers: string[] = [];

  for (let rankIdx = 0; rankIdx < advancingPerGroup; rankIdx += 1) {
    const orderedGroups = rankIdx % 2 === 0 ? groupNames : [...groupNames];
    for (const groupName of orderedGroups) {
      const candidate = groupStandings[groupName]?.[rankIdx];
      if (candidate) {
        seededAdvancers.push(candidate.participantId);
      }
    }
  }

  return seededAdvancers;
}
