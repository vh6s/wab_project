import type {
  Prisma,
  SessionLocationType,
  TournamentFormat,
  TournamentStatus,
} from '@prisma/client';
import { prisma } from '../../src/db.js';
import {
  assignParticipantsToGroups,
  computeStandings,
  generateRoundRobinMatches,
  generateSingleEliminationMatches,
  selectPlayoffAdvancers,
  type GeneratedBracketMatch,
  type StandingMatchInput,
  type StandingParticipantInput,
  type TournamentStanding,
} from '../../src/services/tournaments/tournament-bracket.engine.js';
import { SHOWCASE_GROUP_NAMES } from './groups.seed.js';
import {
  buildZonedDate,
  DAY_MS,
  ENRICHED_BGG,
  HOUR_MS,
  loadApprovedPluginsByGameId,
  loadShowcaseGameCatalog,
  loadShowcaseUserMap,
  requireShowcaseUser,
  resolveShowcaseGame,
  SHOWCASE_OWNER_EMAIL,
  type ShowcaseUser,
} from './seed-helpers.js';

export const SHOWCASE_TOURNAMENT_TITLES = {
  DUNE_CHAMPIONSHIP: 'Velký pražský šampionát v Dune: Imperium',
  KOSTKY_CUP: 'Víkendový pohár v Kostkách (Farkle Online)',
  PRSI_WINTER_LEAGUE: 'Klubová liga v Prší – Zimní pohár',
} as const;

interface SeedTournamentSpec {
  title: string;
  description: string;
  gameQuery: { bggId?: number; title?: string };
  attachPlugin?: boolean;
  organizerEmail: string;
  groupName?: string;
  isPublic: boolean;
  format: TournamentFormat;
  targetStatus: TournamentStatus;
  locationType: SessionLocationType;
  location: string;
  dayOffset: number;
  startHour: number;
  minParticipants: number;
  maxParticipants: number;
  groupCount: number;
  advancingPerGroup: number;
  rulesNotes: string;
  prizeDescription: string;
  participantEmails: readonly string[];
  /** Optional priority ordering for deterministic match outcomes (earlier email wins head-to-head). */
  strengthOrder?: readonly string[];
  /** Optional pair [emailA, emailB] that draws in Round Robin / Group stage. */
  drawPair?: readonly [string, string];
  /** For partial progress states: max round completed (1-indexed), or 'one-semi' for playoff. */
  progressMode?: 'all' | 'rounds-2' | 'one-semi';
}

const TOURNAMENT_SPECS: readonly SeedTournamentSpec[] = [
  {
    title: SHOWCASE_TOURNAMENT_TITLES.DUNE_CHAMPIONSHIP,
    description:
      'Otevřený celopražský vyřazovací pavouk v Duna: Impérium pro 8 hráčů. Odehráno v herně Kostky & Káva na Vinohradech.',
    gameQuery: { bggId: ENRICHED_BGG.DUNE_IMPERIUM },
    organizerEmail: SHOWCASE_OWNER_EMAIL,
    isPublic: true,
    format: 'SINGLE_ELIMINATION',
    targetStatus: 'COMPLETED',
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    dayOffset: -28,
    startHour: 13,
    minParticipants: 4,
    maxParticipants: 8,
    groupCount: 2,
    advancingPerGroup: 2,
    rulesNotes: 'Základní hra bez rozšíření, časový limit 90 minut na duel.',
    prizeDescription: 'Putovní pohár Kostky & Káva + poukaz 1 000 Kč na herní večery.',
    participantEmails: [
      SHOWCASE_OWNER_EMAIL,
      'klara@deskohry.cz',
      'martin.cerny@hraci.cz',
      'petra.novakova@hraci.cz',
      'tomas.svoboda@hraci.cz',
      'jakub.kucera@hraci.cz',
      'ondrej.horak@hraci.cz',
      'filip.marek@hraci.cz',
    ],
    strengthOrder: [
      SHOWCASE_OWNER_EMAIL,
      'klara@deskohry.cz',
      'martin.cerny@hraci.cz',
      'petra.novakova@hraci.cz',
      'tomas.svoboda@hraci.cz',
      'jakub.kucera@hraci.cz',
      'ondrej.horak@hraci.cz',
      'filip.marek@hraci.cz',
    ],
    progressMode: 'all',
  },
  {
    title: SHOWCASE_TOURNAMENT_TITLES.KOSTKY_CUP,
    description:
      'Online turnaj v kostkách KCD (Farkle) s integrovaným herním pluginem. Skupinová fáze je dohraná, právě běží semifinále play-off!',
    gameQuery: { title: 'Kostky' },
    attachPlugin: true,
    organizerEmail: SHOWCASE_OWNER_EMAIL,
    isPublic: true,
    format: 'GROUPS_AND_PLAYOFF',
    targetStatus: 'PLAYOFF',
    locationType: 'ONLINE',
    location: 'Online herna Deskoverz',
    dayOffset: -3,
    startHour: 18,
    minParticipants: 4,
    maxParticipants: 8,
    groupCount: 2,
    advancingPerGroup: 2,
    rulesNotes: 'Hraje se do 4 000 bodů v oficiálním online pluginu Kostky.',
    prizeDescription: 'Sada dřevěných vyřezávaných kostek z Kutné Hory.',
    participantEmails: [
      SHOWCASE_OWNER_EMAIL,
      'klara@deskohry.cz',
      'ondrej.horak@hraci.cz',
      'tomas.svoboda@hraci.cz',
      'petra.novakova@hraci.cz',
      'martin.cerny@hraci.cz',
      'jakub.kucera@hraci.cz',
      'david.pospisil@hraci.cz',
    ],
    strengthOrder: [
      SHOWCASE_OWNER_EMAIL,
      'ondrej.horak@hraci.cz',
      'klara@deskohry.cz',
      'tomas.svoboda@hraci.cz',
      'petra.novakova@hraci.cz',
      'martin.cerny@hraci.cz',
      'jakub.kucera@hraci.cz',
      'david.pospisil@hraci.cz',
    ],
    progressMode: 'one-semi',
  },
  {
    title: 'Turnaj o Krále Marsu (Terraforming Mars)',
    description:
      'Veřejný víkendový turnaj v teraformování Marsu. Registrace jsou otevřené – stačí poslední dva hráči nebo můžeme turnaj rovnou zahájit!',
    gameQuery: { bggId: ENRICHED_BGG.TERRAFORMING_MARS },
    organizerEmail: SHOWCASE_OWNER_EMAIL,
    isPublic: true,
    format: 'SINGLE_ELIMINATION',
    targetStatus: 'REGISTRATION',
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    dayOffset: 10,
    startHour: 10,
    minParticipants: 4,
    maxParticipants: 8,
    groupCount: 2,
    advancingPerGroup: 2,
    rulesNotes: 'Hraje se s draftem výzkumných karet a mapou Tharsis.',
    prizeDescription: '3D tištěné destičky měst a lesů + čestný titul Krále Marsu.',
    participantEmails: [
      SHOWCASE_OWNER_EMAIL,
      'klara@deskohry.cz',
      'martin.cerny@hraci.cz',
      'petra.novakova@hraci.cz',
      'tomas.svoboda@hraci.cz',
      'filip.marek@hraci.cz',
    ],
  },
  {
    title: 'Otevřený turnaj v Azulu',
    description:
      'Přátelská liga v abstraktní klasice Azul pro hráče všech úrovní. Přihlaste se a vyzkoušejte své taktické dovednosti!',
    gameQuery: { bggId: ENRICHED_BGG.AZUL },
    organizerEmail: 'klara@deskohry.cz',
    isPublic: true,
    format: 'ROUND_ROBIN',
    targetStatus: 'REGISTRATION',
    locationType: 'OFFLINE',
    location: 'Bohemia Boards & Brews, Praha',
    dayOffset: 12,
    startHour: 14,
    minParticipants: 4,
    maxParticipants: 8,
    groupCount: 2,
    advancingPerGroup: 2,
    rulesNotes: 'Standardní barevná strana desky, každý s každým na jednu partii.',
    prizeDescription: 'Dárkový voucher do kavárny Bohemia Boards & Brews.',
    participantEmails: [
      'klara@deskohry.cz',
      'eva.vesela@hraci.cz',
      'lucie.dvorakova@hraci.cz',
      'petra.novakova@hraci.cz',
      'marketa.nemcova@hraci.cz',
    ],
  },
  {
    title: 'Liga Kostky & Káva: Brass: Birmingham',
    description:
      'Odehraná klubová liga každý s každým v rámci skupiny Pražské deskovky a pivo.',
    gameQuery: { bggId: ENRICHED_BGG.BRASS_BIRMINGHAM },
    organizerEmail: SHOWCASE_OWNER_EMAIL,
    groupName: SHOWCASE_GROUP_NAMES.PRAHA_PUB,
    isPublic: true,
    format: 'ROUND_ROBIN',
    targetStatus: 'COMPLETED',
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    dayOffset: -42,
    startHour: 18,
    minParticipants: 4,
    maxParticipants: 8,
    groupCount: 2,
    advancingPerGroup: 2,
    rulesNotes: 'Výhra 3 body, remíza 1 bod, rozhoduje celkový rozdíl skóre.',
    prizeDescription: 'Sada kovových žetonů Iron Clays pro vítěze ligy.',
    participantEmails: [
      'martin.cerny@hraci.cz',
      SHOWCASE_OWNER_EMAIL,
      'klara@deskohry.cz',
      'petra.novakova@hraci.cz',
      'tomas.svoboda@hraci.cz',
      'jakub.kucera@hraci.cz',
    ],
    strengthOrder: [
      'martin.cerny@hraci.cz',
      SHOWCASE_OWNER_EMAIL,
      'klara@deskohry.cz',
      'petra.novakova@hraci.cz',
      'tomas.svoboda@hraci.cz',
      'jakub.kucera@hraci.cz',
    ],
    drawPair: [SHOWCASE_OWNER_EMAIL, 'klara@deskohry.cz'],
    progressMode: 'all',
  },
  {
    title: SHOWCASE_TOURNAMENT_TITLES.PRSI_WINTER_LEAGUE,
    description:
      'Skupinový turnaj Turnajového klubu Deskoverz v online Prší s asistentem. Dvě skupiny po čtyřech, nejlepší dva z každé postupují do play-off.',
    gameQuery: { title: 'Prší' },
    attachPlugin: true,
    organizerEmail: SHOWCASE_OWNER_EMAIL,
    groupName: SHOWCASE_GROUP_NAMES.TURNAJOVY_KLUB,
    isPublic: true,
    format: 'GROUPS_AND_PLAYOFF',
    targetStatus: 'GROUP_STAGE',
    locationType: 'ONLINE',
    location: 'Online herna Deskoverz',
    dayOffset: -5,
    startHour: 19,
    minParticipants: 4,
    maxParticipants: 8,
    groupCount: 2,
    advancingPerGroup: 2,
    rulesNotes: 'Hraje se na 3 vítězná kola v každém zápase pomocí pluginu Prší.',
    prizeDescription: 'Klubový odznak šampiona + prémiový balíček mariášových karet.',
    participantEmails: [
      SHOWCASE_OWNER_EMAIL,
      'ondrej.horak@hraci.cz',
      'klara@deskohry.cz',
      'tomas.svoboda@hraci.cz',
      'petra.novakova@hraci.cz',
      'martin.cerny@hraci.cz',
      'filip.marek@hraci.cz',
      'david.pospisil@hraci.cz',
    ],
    strengthOrder: [
      SHOWCASE_OWNER_EMAIL,
      'ondrej.horak@hraci.cz',
      'klara@deskohry.cz',
      'petra.novakova@hraci.cz',
      'martin.cerny@hraci.cz',
      'tomas.svoboda@hraci.cz',
      'filip.marek@hraci.cz',
      'david.pospisil@hraci.cz',
    ],
    progressMode: 'rounds-2',
  },
  {
    title: 'Interní klubová liga v Ark Nově',
    description:
      'Uzavřená liga pouze pro členy Turnajového klubu Deskoverz. Probíhají ligová kola s průběžnou tabulkou.',
    gameQuery: { bggId: ENRICHED_BGG.ARK_NOVA },
    organizerEmail: SHOWCASE_OWNER_EMAIL,
    groupName: SHOWCASE_GROUP_NAMES.TURNAJOVY_KLUB,
    isPublic: false,
    format: 'ROUND_ROBIN',
    targetStatus: 'IN_PROGRESS',
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    dayOffset: -9,
    startHour: 17,
    minParticipants: 4,
    maxParticipants: 8,
    groupCount: 2,
    advancingPerGroup: 2,
    rulesNotes: 'Hraje se na mapách A nebo turnajových mapách 1–8 podle dohody.',
    prizeDescription: 'Rozšíření Mořské světy pro vítěze sezóny.',
    participantEmails: [
      SHOWCASE_OWNER_EMAIL,
      'petra.novakova@hraci.cz',
      'martin.cerny@hraci.cz',
      'klara@deskohry.cz',
      'jakub.kucera@hraci.cz',
      'filip.marek@hraci.cz',
    ],
    strengthOrder: [
      'petra.novakova@hraci.cz',
      SHOWCASE_OWNER_EMAIL,
      'martin.cerny@hraci.cz',
      'klara@deskohry.cz',
      'jakub.kucera@hraci.cz',
      'filip.marek@hraci.cz',
    ],
    progressMode: 'rounds-2',
  },
  {
    title: 'Brněnský pohár v SETI',
    description:
      'Odehraný skupinový pohár Brněnské ligy těžkých Euroher v českém sci-fi hitu SETI.',
    gameQuery: { bggId: ENRICHED_BGG.SETI },
    organizerEmail: 'martin.cerny@hraci.cz',
    groupName: SHOWCASE_GROUP_NAMES.BRNO_EURO,
    isPublic: true,
    format: 'SINGLE_ELIMINATION',
    targetStatus: 'COMPLETED',
    locationType: 'OFFLINE',
    location: 'Meeple Bar Brno',
    dayOffset: -20,
    startHour: 14,
    minParticipants: 4,
    maxParticipants: 4,
    groupCount: 2,
    advancingPerGroup: 2,
    rulesNotes: 'Vyřazovací duely 1v1 se startovními kartami dle turnajových pravidel.',
    prizeDescription: 'Speciální neoprenová podložka SETI.',
    participantEmails: [
      'martin.cerny@hraci.cz',
      'klara@deskohry.cz',
      SHOWCASE_OWNER_EMAIL,
      'petra.novakova@hraci.cz',
    ],
    strengthOrder: [
      'martin.cerny@hraci.cz',
      'klara@deskohry.cz',
      SHOWCASE_OWNER_EMAIL,
      'petra.novakova@hraci.cz',
    ],
    progressMode: 'all',
  },
  {
    title: 'Uzavřený kampaňový duel: Duna – Povstání',
    description:
      'Soukromý mini-turnaj Kampaňové družiny. První semifinále je dohrané, druhé čeká na odehrání.',
    gameQuery: { bggId: ENRICHED_BGG.DUNE_UPRISING },
    organizerEmail: SHOWCASE_OWNER_EMAIL,
    groupName: SHOWCASE_GROUP_NAMES.KAMPANOVA_DRUZINA,
    isPublic: false,
    format: 'SINGLE_ELIMINATION',
    targetStatus: 'IN_PROGRESS',
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Salonek, Praha',
    dayOffset: -2,
    startHour: 18,
    minParticipants: 4,
    maxParticipants: 4,
    groupCount: 2,
    advancingPerGroup: 2,
    rulesNotes: 'Duelový režim s písečnými červy a špehy.',
    prizeDescription: 'Večeře v herně na účet poražených.',
    participantEmails: [
      SHOWCASE_OWNER_EMAIL,
      'martin.cerny@hraci.cz',
      'klara@deskohry.cz',
      'filip.marek@hraci.cz',
    ],
    strengthOrder: [
      SHOWCASE_OWNER_EMAIL,
      'martin.cerny@hraci.cz',
      'klara@deskohry.cz',
      'filip.marek@hraci.cz',
    ],
    progressMode: 'one-semi',
  },
];

interface SeededParticipantRow {
  id: string;
  userId: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  seed: number;
  groupName: string | null;
}

function decideOutcome(
  p1: SeededParticipantRow,
  p2: SeededParticipantRow,
  spec: SeedTournamentSpec,
  allowDraw: boolean
): { winnerId: string | null; isDraw: boolean; score1: number; score2: number } {
  if (allowDraw && spec.drawPair) {
    const [a, b] = spec.drawPair;
    if ((p1.email === a && p2.email === b) || (p1.email === b && p2.email === a)) {
      return { winnerId: null, isDraw: true, score1: 152, score2: 152 };
    }
  }

  const order = spec.strengthOrder ?? spec.participantEmails;
  const r1 = order.indexOf(p1.email);
  const r2 = order.indexOf(p2.email);
  const p1Wins = (r1 === -1 ? 99 : r1) <= (r2 === -1 ? 99 : r2);

  const highScore = spec.gameQuery.title === 'Kostky' ? 4200 : spec.gameQuery.title === 'Prší' ? 3 : 168;
  const lowScore = spec.gameQuery.title === 'Kostky' ? 3450 : spec.gameQuery.title === 'Prší' ? 1 : 147;
  const delta = Math.abs(p1.seed - p2.seed) * (spec.gameQuery.title === 'Prší' ? 0 : 3);

  return p1Wins
    ? { winnerId: p1.id, isDraw: false, score1: highScore + delta, score2: lowScore }
    : { winnerId: p2.id, isDraw: false, score1: lowScore, score2: highScore + delta };
}

async function persistBracket(
  tx: Prisma.TransactionClient,
  tournamentId: string,
  generated: GeneratedBracketMatch[]
): Promise<Map<number, string>> {
  const idByTemp = new Map<number, string>();
  const sorted = [...generated].sort(
    (a, b) => b.roundNumber - a.roundNumber || a.matchOrder - b.matchOrder
  );
  for (const m of sorted) {
    const nextMatchId = m.nextMatchTempIndex !== null ? idByTemp.get(m.nextMatchTempIndex) ?? null : null;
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
    idByTemp.set(m.tempIndex, created.id);
  }
  return idByTemp;
}

async function resolveEliminationBracket(
  tx: Prisma.TransactionClient,
  tournamentId: string,
  participantsById: Map<string, SeededParticipantRow>,
  spec: SeedTournamentSpec,
  baseTime: Date
): Promise<void> {
  const mode = spec.progressMode ?? 'all';
  const allMatches = await tx.tournamentMatch.findMany({
    where: { tournamentId, stage: 'PLAYOFF' },
    orderBy: [{ roundNumber: 'asc' }, { matchOrder: 'asc' }],
  });

  const maxRound = Math.max(...allMatches.map((m) => m.roundNumber));

  for (let round = 1; round <= maxRound; round++) {
    const roundMatches = await tx.tournamentMatch.findMany({
      where: { tournamentId, stage: 'PLAYOFF', roundNumber: round },
      orderBy: { matchOrder: 'asc' },
    });

    for (let idx = 0; idx < roundMatches.length; idx++) {
      const match = roundMatches[idx]!;
      if (match.status !== 'READY' || !match.player1Id || !match.player2Id) continue;

      const p1 = participantsById.get(match.player1Id);
      const p2 = participantsById.get(match.player2Id);
      if (!p1 || !p2) continue;

      if (mode === 'one-semi') {
        // Leave Honza's semifinal (and Final) ready/pending; complete the other semifinal
        if (round > 1 || p1.email === SHOWCASE_OWNER_EMAIL || p2.email === SHOWCASE_OWNER_EMAIL) {
          continue;
        }
      }

      const outcome = decideOutcome(p1, p2, spec, false);
      const completedAt = new Date(baseTime.getTime() + (round * 2 + idx) * HOUR_MS);

      await tx.tournamentMatch.update({
        where: { id: match.id },
        data: {
          player1Score: outcome.score1,
          player2Score: outcome.score2,
          winnerId: outcome.winnerId,
          isDraw: false,
          status: 'COMPLETED',
          completedAt,
        },
      });

      if (match.nextMatchId && outcome.winnerId) {
        const nextMatch = await tx.tournamentMatch.findUnique({ where: { id: match.nextMatchId } });
        if (nextMatch) {
          const nextP1 = match.nextMatchSlot === 1 ? outcome.winnerId : nextMatch.player1Id;
          const nextP2 = match.nextMatchSlot === 2 ? outcome.winnerId : nextMatch.player2Id;
          await tx.tournamentMatch.update({
            where: { id: nextMatch.id },
            data: {
              player1Id: nextP1,
              player2Id: nextP2,
              status: nextP1 && nextP2 ? 'READY' : 'PENDING',
            },
          });
        }
      }

      if (match.nextMatchId === null && outcome.winnerId) {
        const loserId = outcome.winnerId === match.player1Id ? match.player2Id : match.player1Id;
        await tx.tournamentParticipant.update({ where: { id: outcome.winnerId }, data: { finalRank: 1 } });
        await tx.tournamentParticipant.update({ where: { id: loserId }, data: { finalRank: 2 } });

        const semis = await tx.tournamentMatch.findMany({
          where: { tournamentId, nextMatchId: match.id, status: 'COMPLETED' },
        });
        for (const semi of semis) {
          const semiLoser = semi.winnerId === semi.player1Id ? semi.player2Id : semi.player1Id;
          if (semiLoser) {
            await tx.tournamentParticipant.updateMany({
              where: { id: semiLoser, finalRank: null },
              data: { finalRank: 3 },
            });
          }
        }
      }
    }
  }
}

function toStandingParticipants(rows: SeededParticipantRow[]): StandingParticipantInput[] {
  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    seed: r.seed,
    groupName: r.groupName,
    user: { id: r.userId, username: r.username, avatarUrl: r.avatarUrl },
  }));
}

export async function seedTournaments(): Promise<void> {
  console.log('🏆 Seeding public & group tournaments across all formats and states...');

  const userMap = await loadShowcaseUserMap();
  const gameCatalog = await loadShowcaseGameCatalog();
  const pluginByGameId = await loadApprovedPluginsByGameId();

  const allGroups = await prisma.gameGroup.findMany({
    select: { id: true, name: true, visibility: true },
  });
  const groupByName = new Map(allGroups.map((g) => [g.name, g]));

  let createdCount = 0;

  for (let i = 0; i < TOURNAMENT_SPECS.length; i++) {
    const spec = TOURNAMENT_SPECS[i]!;
    const organizer = requireShowcaseUser(userMap, spec.organizerEmail);

    const existing = await prisma.tournament.findFirst({
      where: { title: spec.title, organizerId: organizer.id },
      select: { id: true },
    });
    if (existing) {
      continue;
    }

    const game = resolveShowcaseGame(gameCatalog, spec.gameQuery, i);
    const group = spec.groupName ? groupByName.get(spec.groupName) ?? null : null;
    const effectiveIsPublic = group?.visibility === 'PRIVATE' ? false : spec.isPublic;
    const plugin = spec.attachPlugin ? pluginByGameId.get(game.id) ?? null : null;

    const startTime = buildZonedDate(spec.dayOffset, spec.startHour);
    const endTime =
      spec.targetStatus === 'COMPLETED' ? new Date(startTime.getTime() + 5 * HOUR_MS) : null;

    const resolvedUsers = spec.participantEmails
      .map((email) => userMap.get(email))
      .filter((u): u is ShowcaseUser => u !== undefined);

    const createdTournament = await prisma.$transaction(async (tx) => {
      const tournament = await tx.tournament.create({
        data: {
          title: spec.title,
          description: spec.description,
          gameId: game.id,
          pluginId: plugin?.id ?? null,
          organizerId: organizer.id,
          groupId: group?.id ?? null,
          isPublic: effectiveIsPublic,
          format: spec.format,
          status: spec.targetStatus,
          locationType: spec.locationType,
          location: spec.location,
          startTime,
          endTime,
          minParticipants: spec.minParticipants,
          maxParticipants: spec.maxParticipants,
          groupCount: spec.groupCount,
          advancingPerGroup: spec.advancingPerGroup,
          rulesNotes: spec.rulesNotes,
          prizeDescription: spec.prizeDescription,
        },
        select: { id: true, title: true },
      });

      const participants: SeededParticipantRow[] = [];
      for (let idx = 0; idx < resolvedUsers.length; idx++) {
        const user = resolvedUsers[idx]!;
        const seedNumber = spec.targetStatus === 'REGISTRATION' ? null : idx + 1;
        const created = await tx.tournamentParticipant.create({
          data: {
            tournamentId: tournament.id,
            userId: user.id,
            seed: seedNumber,
            registeredAt: new Date(startTime.getTime() - (resolvedUsers.length - idx) * DAY_MS),
          },
          select: { id: true },
        });
        participants.push({
          id: created.id,
          userId: user.id,
          email: user.email,
          username: user.username,
          avatarUrl: user.avatarUrl,
          seed: idx + 1,
          groupName: null,
        });
      }

      if (spec.targetStatus === 'REGISTRATION') {
        return tournament;
      }

      const participantsById = new Map(participants.map((p) => [p.id, p]));
      const seededIds = participants.map((p) => p.id);

      if (spec.format === 'SINGLE_ELIMINATION') {
        const bracket = generateSingleEliminationMatches(seededIds, 'PLAYOFF');
        await persistBracket(tx, tournament.id, bracket);
        await resolveEliminationBracket(tx, tournament.id, participantsById, spec, startTime);
      } else if (spec.format === 'ROUND_ROBIN') {
        const schedule = generateRoundRobinMatches(seededIds, 'LEAGUE', null);
        const maxRoundToComplete = spec.progressMode === 'rounds-2' ? 2 : 99;
        const standingInputs: StandingMatchInput[] = [];

        for (let mIdx = 0; mIdx < schedule.length; mIdx++) {
          const item = schedule[mIdx]!;
          const p1 = participantsById.get(item.player1Id)!;
          const p2 = participantsById.get(item.player2Id)!;
          const shouldComplete = item.roundNumber <= maxRoundToComplete;

          if (shouldComplete) {
            const outcome = decideOutcome(p1, p2, spec, true);
            const completedAt = new Date(startTime.getTime() + (item.roundNumber * 6 + mIdx) * HOUR_MS);
            await tx.tournamentMatch.create({
              data: {
                tournamentId: tournament.id,
                stage: 'LEAGUE',
                groupName: null,
                roundNumber: item.roundNumber,
                matchOrder: item.matchOrder,
                player1Id: p1.id,
                player2Id: p2.id,
                player1Score: outcome.score1,
                player2Score: outcome.score2,
                winnerId: outcome.winnerId,
                isDraw: outcome.isDraw,
                status: 'COMPLETED',
                completedAt,
              },
            });
            standingInputs.push({
              player1Id: p1.id,
              player2Id: p2.id,
              player1Score: outcome.score1,
              player2Score: outcome.score2,
              winnerId: outcome.winnerId,
              isDraw: outcome.isDraw,
              status: 'COMPLETED',
              groupName: null,
            });
          } else {
            await tx.tournamentMatch.create({
              data: {
                tournamentId: tournament.id,
                stage: 'LEAGUE',
                groupName: null,
                roundNumber: item.roundNumber,
                matchOrder: item.matchOrder,
                player1Id: p1.id,
                player2Id: p2.id,
                status: 'READY',
              },
            });
          }
        }

        if (spec.targetStatus === 'COMPLETED') {
          const standings = computeStandings(toStandingParticipants(participants), standingInputs);
          for (let rank = 0; rank < standings.length; rank++) {
            await tx.tournamentParticipant.update({
              where: { id: standings[rank]!.participantId },
              data: { finalRank: rank + 1 },
            });
          }
        }
      } else {
        // GROUPS_AND_PLAYOFF
        const assignments = assignParticipantsToGroups(seededIds, spec.groupCount);
        const groupBuckets = new Map<string, string[]>();

        for (const item of assignments) {
          const row = participantsById.get(item.participantId)!;
          row.groupName = item.groupName;
          await tx.tournamentParticipant.update({
            where: { id: item.participantId },
            data: { groupName: item.groupName },
          });
          const bucket = groupBuckets.get(item.groupName) ?? [];
          bucket.push(item.participantId);
          groupBuckets.set(item.groupName, bucket);
        }

        const completeAllGroupMatches = spec.targetStatus !== 'GROUP_STAGE';
        const maxGroupRound = completeAllGroupMatches ? 99 : 2;
        const groupMatchInputs: StandingMatchInput[] = [];

        for (const [groupName, memberIds] of groupBuckets.entries()) {
          const groupSchedule = generateRoundRobinMatches(memberIds, 'GROUP', groupName);
          for (let mIdx = 0; mIdx < groupSchedule.length; mIdx++) {
            const item = groupSchedule[mIdx]!;
            const p1 = participantsById.get(item.player1Id)!;
            const p2 = participantsById.get(item.player2Id)!;
            const shouldComplete = item.roundNumber <= maxGroupRound;

            if (shouldComplete) {
              const outcome = decideOutcome(p1, p2, spec, false);
              const completedAt = new Date(startTime.getTime() + (item.roundNumber * 3 + mIdx) * HOUR_MS);
              await tx.tournamentMatch.create({
                data: {
                  tournamentId: tournament.id,
                  stage: 'GROUP',
                  groupName,
                  roundNumber: item.roundNumber,
                  matchOrder: item.matchOrder,
                  player1Id: p1.id,
                  player2Id: p2.id,
                  player1Score: outcome.score1,
                  player2Score: outcome.score2,
                  winnerId: outcome.winnerId,
                  isDraw: outcome.isDraw,
                  status: 'COMPLETED',
                  completedAt,
                },
              });
              groupMatchInputs.push({
                player1Id: p1.id,
                player2Id: p2.id,
                player1Score: outcome.score1,
                player2Score: outcome.score2,
                winnerId: outcome.winnerId,
                isDraw: outcome.isDraw,
                status: 'COMPLETED',
                groupName,
              });
            } else {
              await tx.tournamentMatch.create({
                data: {
                  tournamentId: tournament.id,
                  stage: 'GROUP',
                  groupName,
                  roundNumber: item.roundNumber,
                  matchOrder: item.matchOrder,
                  player1Id: p1.id,
                  player2Id: p2.id,
                  status: 'READY',
                },
              });
            }
          }
        }

        if (spec.targetStatus === 'PLAYOFF' || spec.targetStatus === 'COMPLETED') {
          const standingParticipants = toStandingParticipants(participants);
          const groupStandings: Record<string, TournamentStanding[]> = {};
          for (const groupName of Array.from(groupBuckets.keys()).sort()) {
            groupStandings[groupName] = computeStandings(
              standingParticipants,
              groupMatchInputs,
              groupName
            );
          }
          const advancers = selectPlayoffAdvancers(groupStandings, spec.advancingPerGroup);
          const playoffBracket = generateSingleEliminationMatches(advancers, 'PLAYOFF');
          await persistBracket(tx, tournament.id, playoffBracket);
          await resolveEliminationBracket(
            tx,
            tournament.id,
            participantsById,
            spec,
            new Date(startTime.getTime() + 12 * HOUR_MS)
          );
        }
      }

      return tournament;
    });

    if (group) {
      const existingAnnouncement = await prisma.groupMessage.findFirst({
        where: { groupId: group.id, tournamentId: createdTournament.id, type: 'TOURNAMENT_CREATED' },
        select: { id: true },
      });
      if (!existingAnnouncement) {
        await prisma.groupMessage.create({
          data: {
            groupId: group.id,
            senderId: organizer.id,
            type: 'TOURNAMENT_CREATED',
            content: `${organizer.username} vytvořil/a nový turnaj „${createdTournament.title}“ (${game.title}).`,
            tournamentId: createdTournament.id,
          },
        });
      }
    }

    createdCount += 1;
    console.log(
      `  ✓ Tournament ready: ${createdTournament.title} (${spec.format}, ${spec.targetStatus})`
    );
  }

  console.log(`✅ Tournaments ready (${createdCount} newly created, ${TOURNAMENT_SPECS.length} total).\n`);
}

if (process.argv[1]?.endsWith('tournaments.seed.ts')) {
  seedTournaments()
    .catch((err) => {
      console.error('❌ Error seeding tournaments:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
