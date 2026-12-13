import { describe, it, expect } from 'vitest';
import request from '../request.js';
import { prisma } from '../../src/db.js';
import { createTestGame, createTestUser } from '../helpers.js';

/**
 * ============================================================================
 * INTEGRATION TEST SUITE: PLAYER PROFILE & PERSONAL STATISTICS (/api/users/me)
 * ============================================================================
 *
 * Covers:
 * 1. `GET /api/users/me/profile` – Aggregated lifetime stats, most-played games,
 *    tournament career balance, frequent fellow players/rivals (without email leaks),
 *    recent match feed, collection summary, and deduplication of session-backed tournament matches.
 * 2. `PATCH /api/users/me` – Updating `username`, `bio`, and `avatarUrl` with uniqueness (`409`)
 *    and schema validation (`400`).
 * 3. `401 Unauthorized` – Blocking unauthenticated access to personal profile endpoints.
 */
describe('Hráčský profil a statistiky (/api/users/me)', () => {
  const futureStart = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

  it('401 Unauthorized – odmítne nepřihlášené požadavky na GET /api/users/me/profile a PATCH /api/users/me', async () => {
    const getRes = await request.get('/api/users/me/profile');
    expect(getRes.status).toBe(401);

    const patchRes = await request.patch('/api/users/me').send({ bio: 'Ahoj' });
    expect(patchRes.status).toBe(401);
  });

  it('200 OK – GET /api/users/me/profile vrátí prázdné výchozí statistiky pro nového hráče bez odehraných her', async () => {
    const player = await createTestUser({ username: 'NovacekDeskovek' });

    const res = await request
      .get('/api/users/me/profile')
      .set('Authorization', `Bearer ${player.token}`);

    expect(res.status).toBe(200);
    expect(res.body.player).toMatchObject({
      id: player.id,
      email: player.email,
      username: 'NovacekDeskovek',
      role: 'USER',
    });
    expect(res.body.player.passwordHash).toBeUndefined();
    expect(res.body.player.keycloakId).toBeUndefined();
    expect(res.body.overallStats).toMatchObject({
      totalMatches: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      winRatePercent: 0,
      uniqueGamesPlayed: 0,
      highestScore: null,
      averageScore: null,
    });
    expect(res.body.mostPlayedGames).toEqual([]);
    expect(res.body.frequentPlayers).toEqual([]);
    expect(res.body.recentMatches).toEqual([]);
    expect(res.body.tournamentStats).toMatchObject({
      tournamentsEntered: 0,
      championships: 0,
      podiumFinishes: 0,
      matchesPlayed: 0,
    });
    expect(res.body.collection.summary).toEqual({
      totalOwned: 0,
      totalFavorites: 0,
      totalWishlist: 0,
    });
  });

  it('200 OK – agreguje nejhranější hry, výhry, turnajovou bilanci, spoluhráče i sbírku bez duplicitního započtení propojeného stolu', async () => {
    const hero = await createTestUser({ username: 'MistrKostek', email: 'hero@deskoverz.test' });
    const rival = await createTestUser({ username: 'SouperHonza', email: 'tajny.honza@deskoverz.test' });
    const friend = await createTestUser({ username: 'KamaradkaKlara', email: 'tajna.klara@deskoverz.test' });

    const catan = await createTestGame({ title: 'Osadníci z Katanu', category: 'Rodinná' });
    const duel = await createTestGame({ title: '7 Wonders Duel', category: 'Strategická' });
    const azul = await createTestGame({ title: 'Azul', category: 'Abstraktní' });

    // 1. Two completed Catan sessions (Hero wins 1, Rival wins 1)
    const t0 = Date.now() - 5 * 3600 * 1000;
    await prisma.gameSession.create({
      data: {
        title: 'Večerní Katan #1',
        gameId: catan.id,
        hostId: hero.id,
        inviteCode: 'PRF-CAT1',
        startTime: new Date(t0),
        endTime: new Date(t0 + 60 * 60 * 1000),
        status: 'COMPLETED',
        participants: {
          create: [
            { userId: hero.id, role: 'HOST', status: 'JOINED', score: 10, isWinner: true },
            { userId: rival.id, role: 'PLAYER', status: 'JOINED', score: 8, isWinner: false },
            { userId: friend.id, role: 'PLAYER', status: 'JOINED', score: 7, isWinner: false },
          ],
        },
      },
    });

    await prisma.gameSession.create({
      data: {
        title: 'Večerní Katan #2',
        gameId: catan.id,
        hostId: rival.id,
        inviteCode: 'PRF-CAT2',
        startTime: new Date(t0 + 70 * 60 * 1000),
        endTime: new Date(t0 + 150 * 60 * 1000),
        status: 'COMPLETED',
        participants: {
          create: [
            { userId: rival.id, role: 'HOST', status: 'JOINED', score: 10, isWinner: true },
            { userId: hero.id, role: 'PLAYER', status: 'JOINED', score: 9, isWinner: false },
          ],
        },
      },
    });

    // 2. Tournament in 7 Wonders Duel:
    //    - Match 1 (Round-Robin): standalone completed tournament match (no GameSession) -> Hero wins 72:65
    //    - Match 2 (Round-Robin): linked to a completed GameSession -> Hero wins 80:60 (must NOT count twice in overallStats!)
    const createTourRes = await request
      .post('/api/tournaments')
      .set('Authorization', `Bearer ${hero.token}`)
      .send({
        title: 'Pohár v Duelu',
        gameId: duel.id,
        format: 'ROUND_ROBIN',
        startTime: futureStart,
        minParticipants: 2,
        maxParticipants: 4,
      });
    expect(createTourRes.status).toBe(201);
    const tournamentId = createTourRes.body.tournament.id as string;

    await request.post(`/api/tournaments/${tournamentId}/register`).set('Authorization', `Bearer ${hero.token}`);
    await request.post(`/api/tournaments/${tournamentId}/register`).set('Authorization', `Bearer ${rival.token}`);
    await request.post(`/api/tournaments/${tournamentId}/register`).set('Authorization', `Bearer ${friend.token}`);

    const startTourRes = await request
      .post(`/api/tournaments/${tournamentId}/start`)
      .set('Authorization', `Bearer ${hero.token}`);
    expect(startTourRes.status).toBe(200);

    const tourMatches = startTourRes.body.tournament.matches as Array<{
      id: string;
      player1Id: string;
      player2Id: string;
      player1: { userId: string };
      player2: { userId: string };
    }>;

    const heroVsRivalMatch = tourMatches.find(
      (m) =>
        (m.player1.userId === hero.id && m.player2.userId === rival.id) ||
        (m.player1.userId === rival.id && m.player2.userId === hero.id)
    )!;
    const heroVsFriendMatch = tourMatches.find(
      (m) =>
        (m.player1.userId === hero.id && m.player2.userId === friend.id) ||
        (m.player1.userId === friend.id && m.player2.userId === hero.id)
    )!;
    const rivalVsFriendMatch = tourMatches.find(
      (m) =>
        (m.player1.userId === rival.id && m.player2.userId === friend.id) ||
        (m.player1.userId === friend.id && m.player2.userId === rival.id)
    )!;

    // Standalone tournament match result (no session) -> Hero wins
    const heroParticipantInM1 =
      heroVsRivalMatch.player1.userId === hero.id
        ? heroVsRivalMatch.player1Id
        : heroVsRivalMatch.player2Id;
    const m1P1Score = heroVsRivalMatch.player1.userId === hero.id ? 72 : 65;
    const m1P2Score = heroVsRivalMatch.player1.userId === hero.id ? 65 : 72;

    const recM1 = await request
      .patch(`/api/tournaments/${tournamentId}/matches/${heroVsRivalMatch.id}/result`)
      .set('Authorization', `Bearer ${hero.token}`)
      .send({ winnerId: heroParticipantInM1, player1Score: m1P1Score, player2Score: m1P2Score });
    expect(recM1.status).toBe(200);

    // Session-backed tournament match -> open session & finish it -> Hero wins 80:60
    const openSesRes = await request
      .post(`/api/tournaments/${tournamentId}/matches/${heroVsFriendMatch.id}/session`)
      .set('Authorization', `Bearer ${hero.token}`);
    expect(openSesRes.status).toBe(201);
    const linkedSessionId = openSesRes.body.session.id as string;
    const hostToken = heroVsFriendMatch.player1.userId === hero.id ? hero.token : friend.token;

    const finishSesRes = await request
      .post(`/api/sessions/${linkedSessionId}/finish`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        results: [
          { userId: hero.id, score: 80, isWinner: true },
          { userId: friend.id, score: 60, isWinner: false },
        ],
      });
    expect(finishSesRes.status).toBe(200);

    // Finish third match so tournament completes and Hero gets finalRank = 1
    const recM3 = await request
      .patch(`/api/tournaments/${tournamentId}/matches/${rivalVsFriendMatch.id}/result`)
      .set('Authorization', `Bearer ${hero.token}`)
      .send({ winnerId: rivalVsFriendMatch.player1Id, player1Score: 55, player2Score: 50 });
    expect(recM3.status).toBe(200);

    // 3. Collection items (Catan owned + favorite, Azul wishlist)
    await prisma.userGameCollection.createMany({
      data: [
        { userId: hero.id, gameId: catan.id, isOwned: true, isFavorite: true, inWishlist: false, rating: 9 },
        { userId: hero.id, gameId: azul.id, isOwned: false, isFavorite: false, inWishlist: true },
      ],
    });

    // ACT: Fetch player profile
    const res = await request
      .get('/api/users/me/profile')
      .set('Authorization', `Bearer ${hero.token}`);

    expect(res.status).toBe(200);

    // ASSERT Overall stats: 3 sessions + 1 standalone tournament match = 4 deduplicated matches (3 wins, 1 loss -> 75%)
    expect(res.body.overallStats).toMatchObject({
      totalMatches: 4,
      wins: 3,
      draws: 0,
      losses: 1,
      winRatePercent: 75,
      uniqueGamesPlayed: 2,
      highestScore: 80,
    });

    // ASSERT Most-played games (both have 2 matches; Duel has 2 wins so it ranks 1st)
    expect(res.body.mostPlayedGames).toHaveLength(2);
    expect(res.body.mostPlayedGames[0]).toMatchObject({
      gameId: duel.id,
      title: '7 Wonders Duel',
      matchesPlayed: 2,
      wins: 2,
      winRatePercent: 100,
      bestScore: 80,
    });
    expect(res.body.mostPlayedGames[1]).toMatchObject({
      gameId: catan.id,
      title: 'Osadníci z Katanu',
      matchesPlayed: 2,
      wins: 1,
      winRatePercent: 50,
      bestScore: 10,
    });

    // ASSERT Tournament stats (both tournament matches count in tournamentStats)
    expect(res.body.tournamentStats).toMatchObject({
      tournamentsEntered: 1,
      tournamentsCompleted: 1,
      championships: 1,
      podiumFinishes: 1,
      matchesPlayed: 2,
      matchWins: 2,
      matchDraws: 0,
      matchLosses: 0,
      winRatePercent: 100,
    });
    expect(res.body.tournamentStats.recentTournaments[0]).toMatchObject({
      tournamentId,
      title: 'Pohár v Duelu',
      finalRank: 1,
    });

    // ASSERT Frequent players (Rival played 3x with Hero, Friend played 2x; NO email leaked!)
    expect(res.body.frequentPlayers[0]).toMatchObject({
      userId: rival.id,
      username: 'SouperHonza',
      matchesTogether: 3,
      myWins: 2,
    });
    expect(res.body.frequentPlayers[0].email).toBeUndefined();

    // ASSERT Recent matches & Collection
    expect(res.body.recentMatches).toHaveLength(4);
    expect(res.body.collection.summary).toEqual({
      totalOwned: 1,
      totalFavorites: 1,
      totalWishlist: 1,
    });
    expect(res.body.collection.items).toHaveLength(2);
  });

  it('200 OK / 400 Bad Request / 409 Conflict – PATCH /api/users/me upraví profil, zvaliduje vstupy a ohlídá unikátnost přezdívky', async () => {
    const player = await createTestUser({ username: 'PuvodniJmeno' });
    await createTestUser({ username: 'ObsazeneJmeno' });

    const okRes = await request
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${player.token}`)
      .send({
        username: 'NovySampion_42',
        bio: 'Milovník euroher a rychlých karet.',
        avatarUrl: 'https://example.com/avatars/champion.png',
      });

    expect(okRes.status).toBe(200);
    expect(okRes.body.user).toMatchObject({
      id: player.id,
      username: 'NovySampion_42',
      bio: 'Milovník euroher a rychlých karet.',
      avatarUrl: 'https://example.com/avatars/champion.png',
    });

    const conflictRes = await request
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${player.token}`)
      .send({ username: 'ObsazeneJmeno' });
    expect(conflictRes.status).toBe(409);

    const badUsernameRes = await request
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${player.token}`)
      .send({ username: 'a@' });
    expect(badUsernameRes.status).toBe(400);

    const badAvatarRes = await request
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${player.token}`)
      .send({ avatarUrl: 'javascript:alert(1)' });
    expect(badAvatarRes.status).toBe(400);

    const clearRes = await request
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${player.token}`)
      .send({ bio: '   ', avatarUrl: '' });
    expect(clearRes.status).toBe(200);
    expect(clearRes.body.user.bio).toBeNull();
    expect(clearRes.body.user.avatarUrl).toBeNull();
  });

  it('401 Unauthorized / 200 OK – DELETE /api/users/me smaže i účet bez hesla vlastnící hernu s rezervací a plugin připojený ke stolu', async () => {
    const anonRes = await request.delete('/api/users/me');
    expect(anonRes.status).toBe(401);

    const player = await createTestUser({ username: 'MazanyHrac' });
    await prisma.user.update({ where: { id: player.id }, data: { passwordHash: null } });
    const otherUser = await createTestUser({ username: 'JinyHrac' });
    const game = await createTestGame({ title: 'Smazatelna Hra' });

    const plugin = await prisma.plugin.create({
      data: {
        name: 'Plugin ke smazani',
        gameId: game.id,
        authorId: player.id,
        status: 'APPROVED',
        uiSchema: { html: '<div>Hi</div>' },
      },
    });
    const session = await prisma.gameSession.create({
      data: {
        title: 'Stůl jiného hráče',
        gameId: game.id,
        pluginId: plugin.id,
        hostId: otherUser.id,
        inviteCode: 'DEL-SES1',
        startTime: new Date(futureStart),
      },
    });
    const venue = await prisma.venueProfile.create({
      data: {
        name: 'Herna ke smazání',
        ownerId: player.id,
        status: 'PUBLISHED',
        tables: { create: { name: 'Stůl 1', capacity: 4 } },
      },
      include: { tables: true },
    });
    const reservation = await prisma.venueReservation.create({
      data: {
        venueTableId: venue.tables[0]!.id,
        userId: otherUser.id,
        startAt: new Date(futureStart),
        endAt: new Date(new Date(futureStart).getTime() + 60 * 60 * 1000),
        partySize: 2,
      },
    });

    const delRes = await request
      .delete('/api/users/me')
      .set('Authorization', `Bearer ${player.token}`);
    expect(delRes.status).toBe(200);

    const deletedUser = await prisma.user.findUnique({ where: { id: player.id } });
    const remainingSession = await prisma.gameSession.findUnique({ where: { id: session.id } });
    const deletedReservation = await prisma.venueReservation.findUnique({ where: { id: reservation.id } });

    expect(deletedUser).toBeNull();
    expect(remainingSession).not.toBeNull();
    expect(remainingSession?.pluginId).toBeNull();
    expect(deletedReservation).toBeNull();
  });
});
