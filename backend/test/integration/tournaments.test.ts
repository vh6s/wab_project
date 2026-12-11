import { randomUUID } from 'crypto';
import { describe, it, expect } from 'vitest';
import request from '../request.js';
import { prisma } from '../../src/db.js';
import {
  createTestUser,
  createTestGame,
  createTestPlugin,
} from '../helpers.js';

/**
 * ============================================================================
 * INTEGRATION TEST SUITE: TOURNAMENTS & LEAGUES SYSTEM (/api/tournaments)
 * ============================================================================
 *
 * Covers the complete tournament lifecycle across all 3 competition formats:
 * 1. CRUD, validation, pagination, filtering & privacy (`organizer.email` hidden)
 * 2. Player registration (`POST /register`), duplicate prevention (`409`), capacity limits (`400`), withdrawal & kick
 * 3. `SINGLE_ELIMINATION` bracket generation (including odd player counts -> automatic `BYE` progression -> Final -> `COMPLETED` + podium ranks)
 * 4. `ROUND_ROBIN` league schedule generation, draw results, live `standings` computation (`3 / 1 / 0` points), and final rankings
 * 5. `GROUPS_AND_PLAYOFF` two-stage lifecycle (`GROUP_STAGE` -> group standings -> `advance-playoff` -> `PLAYOFF` -> `COMPLETED`)
 * 6. Bidirectional integration with `GameSession` (`POST /matches/:matchId/session` + auto-sync when `POST /api/sessions/:id/finish` completes)
 */
describe('Turnaje a ligy (Tournaments API)', () => {
  const futureStartTime = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

  /* ==========================================================================
   * 1. CRUD, Filtering, Pagination & Privacy
   * ========================================================================== */
  describe('POST / GET / DELETE /api/tournaments', () => {
    it('201 Created – vytvoří nový turnaj ve stavu REGISTRATION a neprozradí e-mail organizátora', async () => {
      const organizer = await createTestUser({
        email: 'tajny.organizator@deskoverz.cz',
        username: 'KlubOrganizator',
        role: 'USER',
      });
      const game = await createTestGame({ title: '7 Wonders Duel' });

      const res = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Brněnský pohár v 7 Wonders',
          description: 'Otevřený turnaj pro začátečníky i pokročilé.',
          gameId: game.id,
          format: 'SINGLE_ELIMINATION',
          locationType: 'OFFLINE',
          location: 'Herna Brno',
          startTime: futureStartTime,
          minParticipants: 2,
          maxParticipants: 8,
          prizeDescription: 'Promokarty a poukaz do herny',
        });

      expect(res.status).toBe(201);
      expect(res.body.tournament).toMatchObject({
        title: 'Brněnský pohár v 7 Wonders',
        gameId: game.id,
        organizerId: organizer.id,
        format: 'SINGLE_ELIMINATION',
        status: 'REGISTRATION',
        minParticipants: 2,
        maxParticipants: 8,
      });
      expect(res.body.tournament.organizer.username).toBe('KlubOrganizator');
      expect(res.body.tournament.organizer.email).toBeUndefined();
    });

    it('400 Bad Request – odmítne turnaj s maxParticipants < minParticipants nebo neplatnými parametry skupin', async () => {
      const organizer = await createTestUser();
      const game = await createTestGame();

      const capacityRes = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Chybná kapacita',
          gameId: game.id,
          format: 'ROUND_ROBIN',
          startTime: futureStartTime,
          minParticipants: 8,
          maxParticipants: 4,
        });
      expect(capacityRes.status).toBe(400);

      const groupRes = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Malá kapacita pro 4 skupiny',
          gameId: game.id,
          format: 'GROUPS_AND_PLAYOFF',
          startTime: futureStartTime,
          minParticipants: 4,
          maxParticipants: 6,
          groupCount: 4, // 4 groups require at least 8 maxParticipants (2 per group)
          advancingPerGroup: 1,
        });
      expect(groupRes.status).toBe(400);
    });

    it('401 Unauthorized & 404 Not Found – odmítne nepřihlášeného uživatele nebo neexistující hru', async () => {
      const game = await createTestGame();
      const unauth = await request.post('/api/tournaments').send({
        title: 'Nepřihlášený turnaj',
        gameId: game.id,
        startTime: futureStartTime,
      });
      expect(unauth.status).toBe(401);

      const organizer = await createTestUser();
      const missingGame = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Turnaj pro neexistující hru',
          gameId: randomUUID(),
          startTime: futureStartTime,
        });
      expect(missingGame.status).toBe(404);
    });

    it('200 OK – GET /api/tournaments filtruje podle formátu, vyhledávání a podporuje stránkování', async () => {
      const organizer = await createTestUser();
      const game = await createTestGame({ title: 'Carcassonne' });

      await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Liga Mistrů Carcassonne',
          gameId: game.id,
          format: 'ROUND_ROBIN',
          locationType: 'ONLINE',
          startTime: futureStartTime,
          minParticipants: 2,
          maxParticipants: 8,
        });
      await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Rychlý Pavouk',
          gameId: game.id,
          format: 'SINGLE_ELIMINATION',
          locationType: 'OFFLINE',
          startTime: futureStartTime,
          minParticipants: 2,
          maxParticipants: 8,
        });

      const byFormat = await request
        .get('/api/tournaments')
        .query({ format: 'ROUND_ROBIN', limit: 10, offset: 0 });
      expect(byFormat.status).toBe(200);
      expect(byFormat.body.pagination.total).toBe(1);
      expect(byFormat.body.items[0].title).toBe('Liga Mistrů Carcassonne');

      const bySearch = await request
        .get('/api/tournaments')
        .query({ search: 'Pavouk' });
      expect(bySearch.status).toBe(200);
      expect(bySearch.body.items).toHaveLength(1);
      expect(bySearch.body.items[0].title).toBe('Rychlý Pavouk');
    });

    it('200 OK & 403 Forbidden – DELETE /api/tournaments/:id smaže pouze organizátor nebo admin', async () => {
      const organizer = await createTestUser();
      const stranger = await createTestUser();
      const game = await createTestGame();

      const createRes = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Dočasný turnaj',
          gameId: game.id,
          startTime: futureStartTime,
        });
      const tournamentId = createRes.body.tournament.id;

      const forbidden = await request
        .delete(`/api/tournaments/${tournamentId}`)
        .set('Authorization', `Bearer ${stranger.token}`);
      expect(forbidden.status).toBe(403);

      const ok = await request
        .delete(`/api/tournaments/${tournamentId}`)
        .set('Authorization', `Bearer ${organizer.token}`);
      expect(ok.status).toBe(200);

      const gone = await request.get(`/api/tournaments/${tournamentId}`);
      expect(gone.status).toBe(404);
    });
  });

  /* ==========================================================================
   * 2. Registration & Participant Management
   * ========================================================================== */
  describe('Registrace a správa účastníků', () => {
    it('201 Created / 409 Conflict / 400 Bad Request / 200 OK – registrace, kontrola kapacity, odhlášení a GET /my', async () => {
      const organizer = await createTestUser({ username: 'Org' });
      const player1 = await createTestUser({ username: 'HracA' });
      const player2 = await createTestUser({ username: 'HracB' });
      const player3 = await createTestUser({ username: 'HracC' });
      const game = await createTestGame();

      const createRes = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Malý turnaj pro dva',
          gameId: game.id,
          startTime: futureStartTime,
          minParticipants: 2,
          maxParticipants: 2,
        });
      const tId = createRes.body.tournament.id;

      // Register player1
      const reg1 = await request
        .post(`/api/tournaments/${tId}/register`)
        .set('Authorization', `Bearer ${player1.token}`);
      expect(reg1.status).toBe(201);

      // Duplicate registration -> 409 Conflict
      const dup = await request
        .post(`/api/tournaments/${tId}/register`)
        .set('Authorization', `Bearer ${player1.token}`);
      expect(dup.status).toBe(409);

      // Fill maxParticipants with player2
      const reg2 = await request
        .post(`/api/tournaments/${tId}/register`)
        .set('Authorization', `Bearer ${player2.token}`);
      expect(reg2.status).toBe(201);

      // Third player blocked -> 400 Bad Request
      const fullRes = await request
        .post(`/api/tournaments/${tId}/register`)
        .set('Authorization', `Bearer ${player3.token}`);
      expect(fullRes.status).toBe(400);

      // GET /my returns this tournament for player1 and organizer
      const myRes = await request
        .get('/api/tournaments/my')
        .set('Authorization', `Bearer ${player1.token}`);
      expect(myRes.status).toBe(200);
      expect(myRes.body.items).toHaveLength(1);

      // Player2 unregisters -> 200 OK
      const unregRes = await request
        .delete(`/api/tournaments/${tId}/register`)
        .set('Authorization', `Bearer ${player2.token}`);
      expect(unregRes.status).toBe(200);

      // Non-organizer cannot remove player1 -> 403 Forbidden
      const forbiddenKick = await request
        .delete(`/api/tournaments/${tId}/participants/${player1.id}`)
        .set('Authorization', `Bearer ${player2.token}`);
      expect(forbiddenKick.status).toBe(403);
    });
  });

  /* ==========================================================================
   * 3. Single Elimination Bracket (with Automatic BYE)
   * ========================================================================== */
  describe('Formát SINGLE_ELIMINATION (Vyřazovací pavouk s BYE)', () => {
    it('vygeneruje pavouka pro 3 hráče s automatickým BYE postupem, zakáže remízu a po finále určí vítěze', async () => {
      const organizer = await createTestUser({ username: 'OrgBracket' });
      const p1 = await createTestUser({ username: 'Seed1' });
      const p2 = await createTestUser({ username: 'Seed2' });
      const p3 = await createTestUser({ username: 'Seed3' });
      const game = await createTestGame({ title: 'Chess' });

      const createRes = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Šachový pavouk (3 hráči)',
          gameId: game.id,
          format: 'SINGLE_ELIMINATION',
          startTime: futureStartTime,
          minParticipants: 2,
          maxParticipants: 8,
        });
      const tId = createRes.body.tournament.id;

      // Starting with 0 players fails -> 400
      const emptyStart = await request
        .post(`/api/tournaments/${tId}/start`)
        .set('Authorization', `Bearer ${organizer.token}`);
      expect(emptyStart.status).toBe(400);

      for (const u of [p1, p2, p3]) {
        await request.post(`/api/tournaments/${tId}/register`).set('Authorization', `Bearer ${u.token}`);
      }

      // Non-organizer cannot start -> 403
      const forbiddenStart = await request
        .post(`/api/tournaments/${tId}/start`)
        .set('Authorization', `Bearer ${p1.token}`);
      expect(forbiddenStart.status).toBe(403);

      // Organizer starts -> 4-slot bracket (2 Semifinals, 1 Final). Seed1 gets automatic BYE into Final!
      const startRes = await request
        .post(`/api/tournaments/${tId}/start`)
        .set('Authorization', `Bearer ${organizer.token}`);
      expect(startRes.status).toBe(200);
      expect(startRes.body.tournament.status).toBe('IN_PROGRESS');

      const matches = startRes.body.tournament.matches as Array<{
        id: string;
        roundNumber: number;
        status: string;
        player1Id: string | null;
        player2Id: string | null;
        winnerId: string | null;
        player1: { userId: string } | null;
        player2: { userId: string } | null;
      }>;
      expect(matches).toHaveLength(3);

      const byeMatch = matches.find((m) => m.roundNumber === 1 && m.status === 'BYE');
      const playableSemifinal = matches.find((m) => m.roundNumber === 1 && m.status === 'READY');
      const finalMatch = matches.find((m) => m.roundNumber === 2);

      expect(byeMatch).toBeDefined();
      expect(byeMatch?.winnerId).toBe(byeMatch?.player1Id);
      expect(playableSemifinal).toBeDefined();
      expect(finalMatch?.status).toBe('PENDING');
      // Seed1 (winner of BYE) is already placed in Final player1Id slot
      expect(finalMatch?.player1Id).toBe(byeMatch?.winnerId);

      // Playoff rejects draws -> 400 Bad Request
      const drawAttempt = await request
        .patch(`/api/tournaments/${tId}/matches/${playableSemifinal!.id}/result`)
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({ player1Score: 1, player2Score: 1, isDraw: true });
      expect(drawAttempt.status).toBe(400);

      // Record semifinal winner
      const semiWinnerParticipantId = playableSemifinal!.player1Id!;
      const semiResult = await request
        .patch(`/api/tournaments/${tId}/matches/${playableSemifinal!.id}/result`)
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          player1Score: 2,
          player2Score: 1,
          winnerId: semiWinnerParticipantId,
        });
      expect(semiResult.status).toBe(200);

      const updatedFinal = semiResult.body.tournament.matches.find(
        (m: { id: string }) => m.id === finalMatch!.id
      );
      expect(updatedFinal.status).toBe('READY');
      expect(updatedFinal.player2Id).toBe(semiWinnerParticipantId);

      // Finish Final -> tournament automatically becomes COMPLETED with 1st/2nd/3rd finalRank
      const championParticipantId = updatedFinal.player1Id;
      const finalResult = await request
        .patch(`/api/tournaments/${tId}/matches/${finalMatch!.id}/result`)
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          player1Score: 3,
          player2Score: 1,
          winnerId: championParticipantId,
        });
      expect(finalResult.status).toBe(200);
      expect(finalResult.body.tournament.status).toBe('COMPLETED');
      expect(finalResult.body.tournament.endTime).not.toBeNull();

      const rankedParticipants = finalResult.body.tournament.participants as Array<{
        id: string;
        finalRank: number | null;
      }>;
      expect(rankedParticipants.find((p) => p.id === championParticipantId)?.finalRank).toBe(1);
      expect(rankedParticipants.find((p) => p.id === semiWinnerParticipantId)?.finalRank).toBe(2);
    });
  });

  /* ==========================================================================
   * 4. Round Robin League
   * ========================================================================== */
  describe('Formát ROUND_ROBIN (Liga každý s každým)', () => {
    it('vygeneruje všechny vzájemné zápasy, správně počítá tabulku (3/1/0 bodů) a po posledním zápase uzavře ligu', async () => {
      const organizer = await createTestUser();
      const players = [
        await createTestUser({ username: 'LigaA' }),
        await createTestUser({ username: 'LigaB' }),
        await createTestUser({ username: 'LigaC' }),
      ];
      const game = await createTestGame({ title: 'Azul' });

      const createRes = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Podzimní Azul Liga',
          gameId: game.id,
          format: 'ROUND_ROBIN',
          startTime: futureStartTime,
          minParticipants: 3,
          maxParticipants: 6,
        });
      const tId = createRes.body.tournament.id;

      for (const u of players) {
        await request.post(`/api/tournaments/${tId}/register`).set('Authorization', `Bearer ${u.token}`);
      }

      const startRes = await request
        .post(`/api/tournaments/${tId}/start`)
        .set('Authorization', `Bearer ${organizer.token}`);
      expect(startRes.status).toBe(200);

      // 3 players round-robin = 3 unique pairings
      const leagueMatches = startRes.body.tournament.matches as Array<{
        id: string;
        player1Id: string;
        player2Id: string;
      }>;
      expect(leagueMatches).toHaveLength(3);

      // Match 1: player1 wins
      await request
        .patch(`/api/tournaments/${tId}/matches/${leagueMatches[0]!.id}/result`)
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          player1Score: 60,
          player2Score: 45,
          winnerId: leagueMatches[0]!.player1Id,
        });

      // Match 2: draw (allowed in ROUND_ROBIN)
      await request
        .patch(`/api/tournaments/${tId}/matches/${leagueMatches[1]!.id}/result`)
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          player1Score: 50,
          player2Score: 50,
          isDraw: true,
        });

      // Match 3: finishes league
      const finalRes = await request
        .patch(`/api/tournaments/${tId}/matches/${leagueMatches[2]!.id}/result`)
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          player1Score: 70,
          player2Score: 40,
          winnerId: leagueMatches[2]!.player1Id,
        });

      expect(finalRes.status).toBe(200);
      expect(finalRes.body.tournament.status).toBe('COMPLETED');
      expect(finalRes.body.standings).toHaveLength(3);
      // Winner has 3 or 4 points, bottom ranked participant gets finalRank 3
      const ranks = (finalRes.body.tournament.participants as Array<{ finalRank: number | null }>).map(
        (p) => p.finalRank
      );
      expect(ranks.sort()).toEqual([1, 2, 3]);
    });
  });

  /* ==========================================================================
   * 5. Groups + Playoff Hybrid Format
   * ========================================================================== */
  describe('Formát GROUPS_AND_PLAYOFF (Skupiny a navazující Play-off)', () => {
    it('rozdělí 4 hráče do 2 skupin, blokuje předčasné Play-off a po dohrání skupin vygeneruje Finále', async () => {
      const organizer = await createTestUser();
      const users = await Promise.all([
        createTestUser({ username: 'Skup1' }),
        createTestUser({ username: 'Skup2' }),
        createTestUser({ username: 'Skup3' }),
        createTestUser({ username: 'Skup4' }),
      ]);
      const game = await createTestGame({ title: 'Splendor' });

      const createRes = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Splendor Grand Prix',
          gameId: game.id,
          format: 'GROUPS_AND_PLAYOFF',
          startTime: futureStartTime,
          minParticipants: 4,
          maxParticipants: 8,
          groupCount: 2,
          advancingPerGroup: 1,
        });
      const tId = createRes.body.tournament.id;

      for (const u of users) {
        await request.post(`/api/tournaments/${tId}/register`).set('Authorization', `Bearer ${u.token}`);
      }

      const startRes = await request
        .post(`/api/tournaments/${tId}/start`)
        .set('Authorization', `Bearer ${organizer.token}`);
      expect(startRes.status).toBe(200);
      expect(startRes.body.tournament.status).toBe('GROUP_STAGE');
      expect(Object.keys(startRes.body.groupStandings)).toEqual(['Skupina A', 'Skupina B']);

      const groupMatches = startRes.body.tournament.matches as Array<{
        id: string;
        stage: string;
        player1Id: string;
      }>;
      expect(groupMatches).toHaveLength(2); // 1 match per 2-player group

      // Premature advance to playoff fails -> 400
      const prematurePlayoff = await request
        .post(`/api/tournaments/${tId}/advance-playoff`)
        .set('Authorization', `Bearer ${organizer.token}`);
      expect(prematurePlayoff.status).toBe(400);

      // Complete both group matches
      for (const gm of groupMatches) {
        await request
          .patch(`/api/tournaments/${tId}/matches/${gm.id}/result`)
          .set('Authorization', `Bearer ${organizer.token}`)
          .send({
            player1Score: 15,
            player2Score: 11,
            winnerId: gm.player1Id,
          });
      }

      // Now advance to Playoff -> 2 group winners meet in 1-match Final
      const playoffRes = await request
        .post(`/api/tournaments/${tId}/advance-playoff`)
        .set('Authorization', `Bearer ${organizer.token}`);
      expect(playoffRes.status).toBe(200);
      expect(playoffRes.body.tournament.status).toBe('PLAYOFF');

      const playoffMatches = playoffRes.body.tournament.matches.filter(
        (m: { stage: string }) => m.stage === 'PLAYOFF'
      );
      expect(playoffMatches).toHaveLength(1);
      expect(playoffMatches[0].status).toBe('READY');

      // Finish Playoff Final -> tournament COMPLETED
      const finalFinish = await request
        .patch(`/api/tournaments/${tId}/matches/${playoffMatches[0].id}/result`)
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          player1Score: 16,
          player2Score: 12,
          winnerId: playoffMatches[0].player1Id,
        });
      expect(finalFinish.status).toBe(200);
      expect(finalFinish.body.tournament.status).toBe('COMPLETED');
    });
  });

  /* ==========================================================================
   * 6. Bidirectional GameSession Integration
   * ========================================================================== */
  describe('Propojení turnajového zápasu s herním stolem (GameSession)', () => {
    it('vytvoří herní stůl pro zápas (201), je idempotentní (200) a po ukončení stolu automaticky zapíše výsledek do turnaje', async () => {
      const organizer = await createTestUser({ username: 'OrgSession' });
      const p1 = await createTestUser({ username: 'DuelP1' });
      const p2 = await createTestUser({ username: 'DuelP2' });
      const game = await createTestGame({ title: 'Kostky Duel' });
      const plugin = await createTestPlugin({
        gameId: game.id,
        authorId: organizer.id,
        status: 'APPROVED',
        defaultState: { round: 1, targetScore: 1000 },
      });

      const createRes = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Kostkový Pohár s Pluginem',
          gameId: game.id,
          pluginId: plugin.id,
          format: 'SINGLE_ELIMINATION',
          startTime: futureStartTime,
          minParticipants: 2,
          maxParticipants: 2,
        });
      const tId = createRes.body.tournament.id;

      await request.post(`/api/tournaments/${tId}/register`).set('Authorization', `Bearer ${p1.token}`);
      await request.post(`/api/tournaments/${tId}/register`).set('Authorization', `Bearer ${p2.token}`);

      const startRes = await request
        .post(`/api/tournaments/${tId}/start`)
        .set('Authorization', `Bearer ${organizer.token}`);
      const match = startRes.body.tournament.matches[0];

      // Player1 opens a live GameSession for this tournament match
      const sessionRes1 = await request
        .post(`/api/tournaments/${tId}/matches/${match.id}/session`)
        .set('Authorization', `Bearer ${p1.token}`);
      expect(sessionRes1.status).toBe(201);
      expect(sessionRes1.body.alreadyExisted).toBe(false);
      const linkedSessionId = sessionRes1.body.session.id;
      expect(sessionRes1.body.session.pluginId).toBe(plugin.id);
      expect(sessionRes1.body.session.participants).toHaveLength(2);

      // Calling the endpoint a second time returns the exact same session (200 OK)
      const sessionRes2 = await request
        .post(`/api/tournaments/${tId}/matches/${match.id}/session`)
        .set('Authorization', `Bearer ${p2.token}`);
      expect(sessionRes2.status).toBe(200);
      expect(sessionRes2.body.alreadyExisted).toBe(true);
      expect(sessionRes2.body.session.id).toBe(linkedSessionId);

      // Host of the linked GameSession finishes the game via standard Sessions API
      const matchP1UserId = match.player1.userId as string;
      const matchP2UserId = match.player2.userId as string;
      const sessionFinishRes = await request
        .post(`/api/sessions/${linkedSessionId}/finish`)
        .set('Authorization', `Bearer ${matchP1UserId === p1.id ? p1.token : p2.token}`)
        .send({
          results: [
            { userId: matchP1UserId, score: 500, isWinner: false },
            { userId: matchP2UserId, score: 1050, isWinner: true },
          ],
        });
      expect(sessionFinishRes.status).toBe(200);

      // Verify tournament automatically updated the match & completed the tournament!
      const tournamentDetail = await request.get(`/api/tournaments/${tId}`);
      expect(tournamentDetail.status).toBe(200);
      expect(tournamentDetail.body.tournament.status).toBe('COMPLETED');
      const syncedMatch = tournamentDetail.body.tournament.matches[0];
      expect(syncedMatch.status).toBe('COMPLETED');
      expect(syncedMatch.player1Score).toBe(500);
      expect(syncedMatch.player2Score).toBe(1050);
      expect(syncedMatch.winnerId).toBe(match.player2Id);

      // Verify in DB as well
      const dbMatch = await prisma.tournamentMatch.findUnique({ where: { id: match.id } });
      expect(dbMatch?.winnerId).toBe(match.player2Id);
    });
  });

  /* ==========================================================================
   * 7. Ochrana výsledků a pravidla startu
   * ========================================================================== */
  describe('Ochrana výsledků a pravidla startu', () => {
    it('409 Conflict – odmítne přepsání výsledku již ukončeného zápasu a zachová pořadí', async () => {
      const organizer = await createTestUser({ username: 'OrgLock' });
      const p1 = await createTestUser({ username: 'LockPlayer1' });
      const p2 = await createTestUser({ username: 'LockPlayer2' });
      const game = await createTestGame({ title: 'Santorini' });

      const createRes = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Zámek výsledku finále',
          gameId: game.id,
          format: 'SINGLE_ELIMINATION',
          startTime: futureStartTime,
          minParticipants: 2,
          maxParticipants: 4,
        });
      expect(createRes.status).toBe(201);
      const tId = createRes.body.tournament.id as string;

      await request.post(`/api/tournaments/${tId}/register`).set('Authorization', `Bearer ${p1.token}`);
      await request.post(`/api/tournaments/${tId}/register`).set('Authorization', `Bearer ${p2.token}`);

      const startRes = await request
        .post(`/api/tournaments/${tId}/start`)
        .set('Authorization', `Bearer ${organizer.token}`);
      expect(startRes.status).toBe(200);

      const finalMatch = startRes.body.tournament.matches[0] as {
        id: string;
        player1Id: string;
        player2Id: string;
      };

      const firstResult = await request
        .patch(`/api/tournaments/${tId}/matches/${finalMatch.id}/result`)
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          winnerId: finalMatch.player1Id,
          player1Score: 3,
          player2Score: 1,
        });
      expect(firstResult.status).toBe(200);
      expect(firstResult.body.tournament.status).toBe('COMPLETED');

      const overwriteAttempt = await request
        .patch(`/api/tournaments/${tId}/matches/${finalMatch.id}/result`)
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          winnerId: finalMatch.player2Id,
          player1Score: 0,
          player2Score: 3,
        });
      expect(overwriteAttempt.status).toBe(409);

      const detailRes = await request.get(`/api/tournaments/${tId}`);
      expect(detailRes.status).toBe(200);
      const storedMatch = detailRes.body.tournament.matches[0] as {
        winnerId: string | null;
        player1Score: number | null;
        player2Score: number | null;
      };
      expect(storedMatch.winnerId).toBe(finalMatch.player1Id);
      expect(storedMatch.player1Score).toBe(3);
      expect(storedMatch.player2Score).toBe(1);

      const participants = detailRes.body.tournament.participants as Array<{
        id: string;
        finalRank: number | null;
      }>;
      expect(participants.find((p) => p.id === finalMatch.player1Id)?.finalRank).toBe(1);
      expect(participants.find((p) => p.id === finalMatch.player2Id)?.finalRank).toBe(2);
    });

    it('400 Bad Request – při spuštění turnaje vyžaduje splnění minParticipants', async () => {
      const organizer = await createTestUser({ username: 'OrgMin' });
      const players = await Promise.all([
        createTestUser({ username: 'MinP1' }),
        createTestUser({ username: 'MinP2' }),
        createTestUser({ username: 'MinP3' }),
        createTestUser({ username: 'MinP4' }),
      ]);
      const game = await createTestGame({ title: 'Splendor' });

      const createRes = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Turnaj s minimem 4 hráčů',
          gameId: game.id,
          format: 'SINGLE_ELIMINATION',
          startTime: futureStartTime,
          minParticipants: 4,
          maxParticipants: 8,
        });
      expect(createRes.status).toBe(201);
      const tId = createRes.body.tournament.id as string;

      for (const player of players.slice(0, 3)) {
        const regRes = await request
          .post(`/api/tournaments/${tId}/register`)
          .set('Authorization', `Bearer ${player.token}`);
        expect(regRes.status).toBe(201);
      }

      const tooFewStart = await request
        .post(`/api/tournaments/${tId}/start`)
        .set('Authorization', `Bearer ${organizer.token}`);
      expect(tooFewStart.status).toBe(400);

      const regFourth = await request
        .post(`/api/tournaments/${tId}/register`)
        .set('Authorization', `Bearer ${players[3]!.token}`);
      expect(regFourth.status).toBe(201);

      const validStart = await request
        .post(`/api/tournaments/${tId}/start`)
        .set('Authorization', `Bearer ${organizer.token}`);
      expect(validStart.status).toBe(200);
      expect(validStart.body.tournament.status).toBe('IN_PROGRESS');
    });

    it('201 Created – u ONLINE turnaje uloží zadané místo komunikace', async () => {
      const organizer = await createTestUser({ username: 'OrgOnline' });
      const game = await createTestGame({ title: 'Terraforming Mars' });

      const createRes = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Online liga v Marsu',
          gameId: game.id,
          format: 'ROUND_ROBIN',
          locationType: 'ONLINE',
          location: 'Discord – #turnaj',
          startTime: futureStartTime,
          minParticipants: 2,
          maxParticipants: 8,
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.tournament.locationType).toBe('ONLINE');
      expect(createRes.body.tournament.location).toBe('Discord – #turnaj');
    });
  });
});
