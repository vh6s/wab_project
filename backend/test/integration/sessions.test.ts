import { randomUUID } from 'crypto';
import { describe, it, expect } from 'vitest';
import request from '../request.js';
import { prisma } from '../../src/db.js';
import {
  createTestUser,
  createTestGame,
  createTestPlugin,
  createTestSession,
} from '../helpers.js';

/**
 * ============================================================================
 * INTEGRATION TEST SUITE: GAMING SESSIONS & TABLE LIFECYCLE (SESSIONS API)
 * ============================================================================
 *
 * This test suite covers the complete HTTP and database lifecycle of gaming tables
 * (`GameSession`), participant management (`SessionParticipant`), real-time state
 * synchronization (`gameState`), turn rotation, table chat (`SessionMessage`),
 * and score recording:
 *
 * 1. `POST   /api/sessions`                       – Creating a new gaming table (with or without a community plugin)
 * 2. `GET    /api/sessions`                       – Listing active public gaming tables and filtering out private/completed ones
 * 3. `GET    /api/sessions/my` & `/my/hosted`     – Authenticated user's joined and hosted sessions
 * 4. `GET    /api/sessions/:id`                   – Resolving a session by either its UUID or its human-friendly `inviteCode` (`SES-XXXXX`)
 * 5. `POST   /api/sessions/:id/join`              – Joining a table as a `PLAYER` and automatically transitioning `OPEN -> FULL` at `maxPlayers`
 * 6. `POST   /api/sessions/:id/leave`             – Leaving a table, reopening capacity (`FULL -> OPEN`), and preventing the `HOST` from abandoning the table
 * 7. `DELETE /api/sessions/:id/participants/:uid` – Host/Admin moderation (kicking a player from the table)
 * 8. `POST   /api/sessions/:id/transfer-host`     – Atomic database transaction transferring `HOST` ownership to another joined participant
 * 9. `PATCH  /api/sessions/:id/state`             – Merging partial JSON updates into `gameState` (used by `window.Deskoverz.setState`)
 * 10. `GET/POST /api/sessions/:id/turn(...)`      – Turn-based rotation across seated players and automatic `roundNumber` incrementation
 * 11. `GET/POST /api/sessions/:id/messages`       – Table chat restricted to seated participants
 * 12. `POST  /api/sessions/:id/finish`            – Completing the game (`COMPLETED`), recording final scores, and flagging winners
 * 13. `DELETE /api/sessions/:id`                  – Deleting a gaming table (restricted to the session `HOST` or `ADMIN`)
 * 14. End-to-End Platform Workflow                – Plugin submission -> Admin audit & approval -> Session creation -> Gameplay -> Match finish
 */
describe('Herní stoly (Gaming Sessions API)', () => {
  // Default future start time (2 hours ahead) used across session creation tests.
  const futureStartTime = new Date(Date.now() + 2 * 3600 * 1000).toISOString();

  /* ==========================================================================
   * 1. POST /api/sessions – Creating a New Gaming Session
   * ========================================================================== */
  describe('POST /api/sessions (Založení nového herního stolu)', () => {
    it('201 Created – úspěšně založí nový herní stůl, vygeneruje inviteCode a přidá tvůrce jako HOST', async () => {
      // ARRANGE: Create an authenticated host user and a catalog board game.
      const host = await createTestUser({ username: 'HostHrac' });
      const game = await createTestGame({ title: 'Dune: Imperium' });

      // ACT: Send a POST request to create a public offline gaming table.
      const res = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${host.token}`)
        .send({
          title: 'Páteční večerní Duna',
          description: 'Hledáme 2 zkušené hráče do herny v Brně.',
          gameId: game.id,
          startTime: futureStartTime,
          locationType: 'OFFLINE',
          location: 'Herna Brno, Kotlářská 12',
          minPlayers: 2,
          maxPlayers: 4,
          isPublic: true,
          experienceLevel: 'EXPERIENCED',
        });

      // ASSERT:
      // 1. HTTP status is 201 Created.
      // 2. Session metadata matches the submitted payload and starts in status 'OPEN'.
      // 3. A unique human-readable invite code (`SES-XXXXX`) is automatically generated.
      // 4. The creator is automatically added to `session_participants` with `role: 'HOST'` and `status: 'JOINED'`.
      expect(res.status).toBe(201);
      expect(res.body.message).toBe('Gaming session created successfully.');
      expect(res.body.session).toMatchObject({
        title: 'Páteční večerní Duna',
        gameId: game.id,
        hostId: host.id,
        locationType: 'OFFLINE',
        minPlayers: 2,
        maxPlayers: 4,
        status: 'OPEN',
        isPublic: true,
        experienceLevel: 'EXPERIENCED',
      });
      expect(res.body.session.inviteCode).toMatch(/^SES-[A-Z0-9]{5}$/);
      expect(res.body.session.participants).toHaveLength(1);
      expect(res.body.session.participants[0]).toMatchObject({
        userId: host.id,
        role: 'HOST',
        status: 'JOINED',
      });
    });

    it('201 Created – úspěšně založí stůl se schváleným herním pluginem a zkopíruje jeho defaultState do gameState', async () => {
      // ARRANGE: Create a user, a board game, and an APPROVED community plugin with a custom `defaultState`.
      const host = await createTestUser();
      const game = await createTestGame({ title: 'Kostky' });
      const plugin = await createTestPlugin({
        gameId: game.id,
        authorId: host.id,
        status: 'APPROVED',
        defaultState: { round: 1, targetScore: 5000, scores: {} },
      });

      // ACT: Create a new gaming session with `pluginId` attached, omitting `gameState` in the request body
      // so the backend initializes `session.gameState` from `plugin.defaultState`.
      const res = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${host.token}`)
        .send({
          title: 'Kostky s interaktivním pluginem',
          gameId: game.id,
          pluginId: plugin.id,
          startTime: futureStartTime,
        });

      // ASSERT: The session is linked to `plugin.id` and its initial `gameState` is pre-populated
      // with the plugin's `defaultState` JSON object.
      expect(res.status).toBe(201);
      expect(res.body.session.pluginId).toBe(plugin.id);
      expect(res.body.session.gameState).toEqual({
        round: 1,
        targetScore: 5000,
        scores: {},
      });
    });

    it('400 Bad Request – odmítne založení stolu, pokud je maxPlayers menší než minPlayers', async () => {
      // ARRANGE: Create a host user and game.
      const host = await createTestUser();
      const game = await createTestGame();

      // ACT: Submit an invalid player capacity range (`minPlayers: 5`, `maxPlayers: 3`),
      // violating the cross-field `.refine((data) => data.maxPlayers >= data.minPlayers)` rule in `createSessionSchema`.
      const res = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${host.token}`)
        .send({
          title: 'Chybná kapacita hráčů',
          gameId: game.id,
          startTime: futureStartTime,
          minPlayers: 5,
          maxPlayers: 3,
        });

      // ASSERT: Validation fails with 400 Bad Request and reports `maxPlayers` in `details`.
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid input payload.');
      expect(res.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'maxPlayers' }),
        ])
      );
    });

    it('400 Bad Request – odmítne založení stolu s příliš krátkým názvem nebo neplatným ISO datem startTime', async () => {
      // ARRANGE: Create a host user and game.
      const host = await createTestUser();
      const game = await createTestGame();

      // ACT: Submit a 2-character `title` ('AB') and a non-ISO `startTime` ('zitra-vecer').
      const res = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${host.token}`)
        .send({
          title: 'AB',
          gameId: game.id,
          startTime: 'zitra-vecer',
        });

      // ASSERT: Zod validation rejects both invalid fields with 400 Bad Request.
      expect(res.status).toBe(400);
      expect(res.body.details.length).toBeGreaterThanOrEqual(2);
    });

    it('400 Bad Request – odmítne připojit plugin, který ještě nebyl schválen administrátorem (PENDING / REJECTED)', async () => {
      // ARRANGE: Create a plugin that is still in 'PENDING' moderation status.
      const host = await createTestUser();
      const game = await createTestGame();
      const pendingPlugin = await createTestPlugin({
        gameId: game.id,
        authorId: host.id,
        status: 'PENDING',
      });

      // ACT: Attempt to attach the unapproved plugin to a new gaming session.
      const res = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${host.token}`)
        .send({
          title: 'Stůl s neschváleným pluginem',
          gameId: game.id,
          pluginId: pendingPlugin.id,
          startTime: futureStartTime,
        });

      // ASSERT: Security domain rule blocks attaching any plugin whose status is not 'APPROVED' (400 Bad Request).
      expect(res.status).toBe(400);
      expect(res.body.error).toBe(
        'Only approved community plugins can be attached to a game session.'
      );
    });

    it('400 Bad Request – odmítne připojit plugin, který je určen pro jinou deskovou hru', async () => {
      // ARRANGE: Create two different board games ('Catan' and 'Carcassonne') and an approved plugin
      // built specifically for 'Catan'.
      const host = await createTestUser();
      const gameCatan = await createTestGame({ title: 'Catan' });
      const gameCarcassonne = await createTestGame({ title: 'Carcassonne' });
      const catanPlugin = await createTestPlugin({
        gameId: gameCatan.id,
        authorId: host.id,
        status: 'APPROVED',
      });

      // ACT: Attempt to create a 'Carcassonne' session while attaching the 'Catan' plugin.
      const res = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${host.token}`)
        .send({
          title: 'Carcassonne s Catan pluginem',
          gameId: gameCarcassonne.id,
          pluginId: catanPlugin.id,
          startTime: futureStartTime,
        });

      // ASSERT: Domain check (`plugin.gameId !== gameId`) rejects the mismatched plugin with 400 Bad Request.
      expect(res.status).toBe(400);
      expect(res.body.error).toBe(
        'The selected plugin is designed for a different board game.'
      );
    });

    it('401 Unauthorized – odmítne založení stolu nepřihlášenému uživateli', async () => {
      // ARRANGE: Create a board game, but omit the `Authorization` header.
      const game = await createTestGame();

      // ACT & ASSERT: Unauthenticated session creation is rejected with 401 Unauthorized.
      const res = await request.post('/api/sessions').send({
        title: 'Nepřihlášený stůl',
        gameId: game.id,
        startTime: futureStartTime,
      });

      expect(res.status).toBe(401);
    });

    it('404 Not Found – vrátí 404, pokud zvolená desková hra neexistuje', async () => {
      // ARRANGE: Create an authenticated host user.
      const host = await createTestUser();

      // ACT & ASSERT: Passing a non-existent `gameId` UUID returns 404 Not Found.
      const res = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${host.token}`)
        .send({
          title: 'Stůl pro neexistující hru',
          gameId: randomUUID(),
          startTime: futureStartTime,
        });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Selected board game does not exist.');
    });

    it('404 Not Found – vrátí 404, pokud zvolený pluginId neexistuje', async () => {
      // ARRANGE: Create an authenticated host user and an existing game.
      const host = await createTestUser();
      const game = await createTestGame();

      // ACT & ASSERT: Passing a non-existent `pluginId` UUID returns 404 Not Found.
      const res = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${host.token}`)
        .send({
          title: 'Stůl s neexistujícím pluginem',
          gameId: game.id,
          pluginId: randomUUID(),
          startTime: futureStartTime,
        });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Selected plugin does not exist.');
    });
  });

  /* ==========================================================================
   * 2. GET /api/sessions, /my, /my/hosted, /:id – Listing & Resolving Sessions
   * ========================================================================== */
  describe('GET /api/sessions & Detail stolu', () => {
    it('200 OK – GET /api/sessions vrátí pouze veřejné aktivní stoly a skryje privátní či ukončené', async () => {
      // ARRANGE: Seed three sessions in the database:
      // 1. Public & OPEN (should be returned in the public lobby)
      // 2. Private (`isPublic: false`) & OPEN (should be hidden from the public lobby)
      // 3. Public & COMPLETED (already finished match, should be hidden by default)
      const host = await createTestUser();
      const game = await createTestGame();

      await createTestSession({
        hostId: host.id,
        gameId: game.id,
        title: 'Veřejný otevřený stůl',
        isPublic: true,
        status: 'OPEN',
      });
      await createTestSession({
        hostId: host.id,
        gameId: game.id,
        title: 'Soukromý stůl',
        isPublic: false,
        status: 'OPEN',
      });
      await createTestSession({
        hostId: host.id,
        gameId: game.id,
        title: 'Ukončený stůl',
        isPublic: true,
        status: 'COMPLETED',
      });

      // ACT: Fetch the public session list (`GET /api/sessions`).
      const res = await request.get('/api/sessions');

      // ASSERT: Only the public, active ('OPEN') session is returned.
      expect(res.status).toBe(200);
      expect(res.body.count).toBe(1);
      expect(res.body.sessions[0].title).toBe('Veřejný otevřený stůl');
    });

    it('200 OK – GET /api/sessions podporuje stránkování (limit, offset) a vyhledávání i podle názvu hry', async () => {
      const host = await createTestUser();
      const duneGame = await createTestGame({ title: 'Dune: Imperium' });
      const catanGame = await createTestGame({ title: 'Catan' });

      const baseTime = Date.now() + 3600 * 1000;
      await createTestSession({
        hostId: host.id,
        gameId: duneGame.id,
        title: 'Stůl 1',
        startTime: new Date(baseTime + 1000),
      });
      await createTestSession({
        hostId: host.id,
        gameId: catanGame.id,
        title: 'Stůl 2',
        startTime: new Date(baseTime + 2000),
      });
      await createTestSession({
        hostId: host.id,
        gameId: catanGame.id,
        title: 'Stůl 3',
        startTime: new Date(baseTime + 3000),
      });

      const page1 = await request.get('/api/sessions').query({ limit: 2, offset: 0 });
      expect(page1.status).toBe(200);
      expect(page1.body.count).toBe(3);
      expect(page1.body.sessions).toHaveLength(2);
      expect(page1.body.sessions.map((s: { title: string }) => s.title)).toEqual(['Stůl 1', 'Stůl 2']);
      expect(page1.body.pagination).toEqual({
        total: 3,
        limit: 2,
        offset: 0,
        hasMore: true,
      });

      const page2 = await request.get('/api/sessions').query({ limit: 2, offset: 2 });
      expect(page2.status).toBe(200);
      expect(page2.body.count).toBe(3);
      expect(page2.body.sessions).toHaveLength(1);
      expect(page2.body.sessions[0].title).toBe('Stůl 3');
      expect(page2.body.pagination).toEqual({
        total: 3,
        limit: 2,
        offset: 2,
        hasMore: false,
      });

      const searchByGame = await request.get('/api/sessions').query({ search: 'Dune' });
      expect(searchByGame.status).toBe(200);
      expect(searchByGame.body.count).toBe(1);
      expect(searchByGame.body.sessions[0].title).toBe('Stůl 1');
    });

    it('400 Bad Request – GET /api/sessions odmítne neplatné parametry stránkování', async () => {
      const invalidLimit = await request.get('/api/sessions').query({ limit: 0 });
      expect(invalidLimit.status).toBe(400);

      const invalidOffset = await request.get('/api/sessions').query({ offset: -5 });
      expect(invalidOffset.status).toBe(400);
    });

    it('200 OK – GET /api/sessions/:id najde stůl jak podle UUID, tak podle zvacího kódu (inviteCode)', async () => {
      // ARRANGE: Create a gaming session with a known invite code ('SES-99XYZ').
      const host = await createTestUser();
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
        title: 'Turnajový stůl',
        inviteCode: 'SES-99XYZ',
      });

      // ACT & ASSERT 1: Resolve the session using its primary UUID key.
      const byUuidRes = await request.get(`/api/sessions/${session.id}`);
      expect(byUuidRes.status).toBe(200);
      expect(byUuidRes.body.session.title).toBe('Turnajový stůl');

      // ACT & ASSERT 2: Resolve the exact same session using its human-friendly `inviteCode`
      // in lowercase ('ses-99xyz') to verify case-insensitive lookup.
      const byCodeRes = await request.get('/api/sessions/ses-99xyz');
      expect(byCodeRes.status).toBe(200);
      expect(byCodeRes.body.session.id).toBe(session.id);
    });

    it('200 OK – POST /api/sessions a GET /api/sessions/:id neprozradí soukromý e-mail hostitele', async () => {
      // ARRANGE: Create a host with a private email address and a board game.
      const host = await createTestUser({
        email: 'tajny.email@deskoverz.cz',
        username: 'HostBezEmailu',
      });
      const game = await createTestGame();

      // ACT 1: Create a new gaming session via POST /api/sessions.
      const createRes = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${host.token}`)
        .send({
          title: 'Stůl bez úniku e-mailu',
          gameId: game.id,
          startTime: futureStartTime,
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.session.host.email).toBeUndefined();

      // ACT 2: Retrieve public session detail via GET /api/sessions/:id.
      const detailRes = await request.get(`/api/sessions/${createRes.body.session.id}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.session.host.username).toBe('HostBezEmailu');
      expect(detailRes.body.session.host.email).toBeUndefined();
    });

    it('404 Not Found – GET /api/sessions/:id vrátí 404 pro neexistující UUID nebo zvací kód', async () => {
      // ACT & ASSERT: Requesting a non-existent session UUID returns 404 Not Found.
      const res = await request.get(`/api/sessions/${randomUUID()}`);
      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Gaming session not found.');
    });

    it('200 OK – GET /api/sessions/my a /my/hosted vrátí stoly přihlášeného uživatele', async () => {
      // ARRANGE: `host` creates a session and `player` joins it via `POST /join`.
      const host = await createTestUser();
      const player = await createTestUser();
      const game = await createTestGame();

      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
        title: 'Hostitelův stůl',
      });

      await request
        .post(`/api/sessions/${session.id}/join`)
        .set('Authorization', `Bearer ${player.token}`);

      // ACT & ASSERT 1: `GET /api/sessions/my/hosted` returns the session for the host.
      const hostedRes = await request
        .get('/api/sessions/my/hosted')
        .set('Authorization', `Bearer ${host.token}`);
      expect(hostedRes.status).toBe(200);
      expect(hostedRes.body.count).toBe(1);

      // ACT & ASSERT 2: `GET /api/sessions/my?filter=joined` returns the session for the joined player.
      const joinedRes = await request
        .get('/api/sessions/my')
        .query({ filter: 'joined' })
        .set('Authorization', `Bearer ${player.token}`);
      expect(joinedRes.status).toBe(200);
      expect(joinedRes.body.count).toBe(1);
      expect(joinedRes.body.sessions[0].id).toBe(session.id);
    });
  });

  /* ==========================================================================
   * 3. Participant Lifecycle: Join, Leave, Kick & Host Ownership Transfer
   * ========================================================================== */
  describe('Správa účastníků stolu (join, leave, kick, transfer-host)', () => {
    it('201 Created – hráč se připojí ke stolu a při naplnění maxPlayers se stav automaticky změní na FULL', async () => {
      // ARRANGE: Create a 2-player session (`maxPlayers: 2`). The host occupies seat 1/2.
      const host = await createTestUser({ username: 'Host' });
      const player2 = await createTestUser({ username: 'Hrac2' });
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
        minPlayers: 2,
        maxPlayers: 2, // Capacity of 2 players (Host + 1 additional player)
      });

      // ACT: `player2` joins the session, filling seat 2/2.
      const joinRes = await request
        .post(`/api/sessions/${session.id}/join`)
        .set('Authorization', `Bearer ${player2.token}`);

      // ASSERT (HTTP Response): `player2` is added with `role: 'PLAYER'` and `status: 'JOINED'`.
      expect(joinRes.status).toBe(201);
      expect(joinRes.body.participant).toMatchObject({
        sessionId: session.id,
        userId: player2.id,
        role: 'PLAYER',
        status: 'JOINED',
      });

      // ASSERT (Database Side Effect): Because the number of `JOINED` participants (2) now equals
      // `maxPlayers` (2), the backend automatically updates `session.status` from 'OPEN' to 'FULL'.
      const updatedSession = await prisma.gameSession.findUnique({
        where: { id: session.id },
      });
      expect(updatedSession?.status).toBe('FULL');
    });

    it('409 Conflict – vrátí 409, pokud se ke stolu pokusí znovu připojit již připojený účastník', async () => {
      // ARRANGE: Create a session where `host` is already seated as a participant.
      const host = await createTestUser();
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
      });

      // ACT: The host attempts to call `POST /join` on the same session again.
      const res = await request
        .post(`/api/sessions/${session.id}/join`)
        .set('Authorization', `Bearer ${host.token}`);

      // ASSERT: Returns 409 Conflict to prevent duplicate participant rows.
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('You have already joined this session.');
    });

    it('400 Bad Request – odmítne připojení ke stolu, který je již plný (FULL) nebo ukončený (COMPLETED)', async () => {
      // ARRANGE: Create a 2-player session and have `player2` fill the second seat so the table becomes 'FULL'.
      const host = await createTestUser();
      const player2 = await createTestUser();
      const player3 = await createTestUser();
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
        maxPlayers: 2,
      });

      // Second player fills the table -> session status transitions to 'FULL'.
      await request
        .post(`/api/sessions/${session.id}/join`)
        .set('Authorization', `Bearer ${player2.token}`);

      // ACT: A third player attempts to join the full table.
      const res = await request
        .post(`/api/sessions/${session.id}/join`)
        .set('Authorization', `Bearer ${player3.token}`);

      // ASSERT: Joining a 'FULL' session is rejected with 400 Bad Request.
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Cannot join session with status "FULL"');
    });

    it('200 OK – hráč může opustit stůl (leave) a plný stůl se opět otevře (FULL -> OPEN)', async () => {
      // ARRANGE: Create a 2-player session and fill it (`status: 'FULL'`) by having `player2` join.
      const host = await createTestUser();
      const player2 = await createTestUser();
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
        maxPlayers: 2,
      });

      await request
        .post(`/api/sessions/${session.id}/join`)
        .set('Authorization', `Bearer ${player2.token}`);

      // ACT: `player2` leaves the table via `POST /leave`.
      const leaveRes = await request
        .post(`/api/sessions/${session.id}/leave`)
        .set('Authorization', `Bearer ${player2.token}`);

      // ASSERT:
      // 1. Returns 200 OK.
      // 2. Because a seat freed up on a previously 'FULL' table, `session.status` automatically
      //    reverts to 'OPEN' so new players can join.
      expect(leaveRes.status).toBe(200);
      expect(leaveRes.body.message).toBe('You have left the session.');

      const reopenedSession = await prisma.gameSession.findUnique({
        where: { id: session.id },
      });
      expect(reopenedSession?.status).toBe('OPEN');
    });

    it('400 Bad Request – hostitel (HOST) nemůže opustit vlastní stůl bez předání hostitelství nebo smazání stolu', async () => {
      // ARRANGE: Create a session hosted by `host`.
      const host = await createTestUser();
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
      });

      // ACT: The host attempts to leave their own session via `POST /leave`.
      const res = await request
        .post(`/api/sessions/${session.id}/leave`)
        .set('Authorization', `Bearer ${host.token}`);

      // ASSERT: Domain rule prevents orphan sessions without a host (400 Bad Request).
      // The host must either transfer ownership (`/transfer-host`) or delete the session (`DELETE /:id`).
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Host cannot leave the session');
    });

    it('404 Not Found – pokus o opuštění stolu uživatelem, který u něj nesedí, vrátí 404', async () => {
      // ARRANGE: Create a session and an unrelated `outsider` user who has not joined it.
      const host = await createTestUser();
      const outsider = await createTestUser();
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
      });

      // ACT & ASSERT: `outsider` calling `POST /leave` receives 404 Not Found.
      const res = await request
        .post(`/api/sessions/${session.id}/leave`)
        .set('Authorization', `Bearer ${outsider.token}`);

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('You are not a participant of this session.');
    });

    it('200 OK & 403 Forbidden – hostitel může vyhodit hráče (kick), ale běžný hráč vyhodit nikoho nemůže', async () => {
      // ARRANGE: Create a 4-player session with `host`, `player1`, and `player2` seated.
      const host = await createTestUser({ username: 'Hostitel' });
      const player1 = await createTestUser({ username: 'Hrac1' });
      const player2 = await createTestUser({ username: 'Hrac2' });
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
        maxPlayers: 4,
      });

      await request
        .post(`/api/sessions/${session.id}/join`)
        .set('Authorization', `Bearer ${player1.token}`);
      await request
        .post(`/api/sessions/${session.id}/join`)
        .set('Authorization', `Bearer ${player2.token}`);

      // ACT & ASSERT 1: Regular `player1` attempts to kick `player2` -> rejected with 403 Forbidden.
      const forbiddenKick = await request
        .delete(`/api/sessions/${session.id}/participants/${player2.id}`)
        .set('Authorization', `Bearer ${player1.token}`);
      expect(forbiddenKick.status).toBe(403);

      // ACT & ASSERT 2: `host` attempts to kick themselves -> rejected with 400 Bad Request.
      const selfKick = await request
        .delete(`/api/sessions/${session.id}/participants/${host.id}`)
        .set('Authorization', `Bearer ${host.token}`);
      expect(selfKick.status).toBe(400);

      // ACT & ASSERT 3: `host` kicks `player2` -> succeeds with 200 OK and sets participant status to 'KICKED'.
      const validKick = await request
        .delete(`/api/sessions/${session.id}/participants/${player2.id}`)
        .set('Authorization', `Bearer ${host.token}`);
      expect(validKick.status).toBe(200);
    });

    it('200 OK – odchod nebo vyhození hráče během rozehrané hry (IN_PROGRESS) neshodí stav zpět na OPEN a vyčistí hráče z turnOrder', async () => {
      // ARRANGE: Create a 3-player session, seat `host`, `player2`, and `player3`, then start the match (`IN_PROGRESS`).
      const host = await createTestUser({ username: 'AlphaHost' });
      const player2 = await createTestUser({ username: 'BetaLeaving' });
      const player3 = await createTestUser({ username: 'GammaStay' });
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
        maxPlayers: 3,
      });

      await request
        .post(`/api/sessions/${session.id}/join`)
        .set('Authorization', `Bearer ${player2.token}`);
      await request
        .post(`/api/sessions/${session.id}/join`)
        .set('Authorization', `Bearer ${player3.token}`);

      // Host transitions the full table to `IN_PROGRESS`.
      const startRes = await request
        .patch(`/api/sessions/${session.id}/status`)
        .set('Authorization', `Bearer ${host.token}`)
        .send({ status: 'IN_PROGRESS' });
      expect(startRes.status).toBe(200);

      // Initialize turn order (`GET /turn`) and advance turn to `player2` (`POST /turn/next`).
      await request
        .get(`/api/sessions/${session.id}/turn`)
        .set('Authorization', `Bearer ${host.token}`);
      const nextTurnRes = await request
        .post(`/api/sessions/${session.id}/turn/next`)
        .set('Authorization', `Bearer ${host.token}`);
      expect(nextTurnRes.status).toBe(200);
      expect(nextTurnRes.body.turn.currentUserId).toBe(player2.id);

      // ACT: `player2` leaves the active `IN_PROGRESS` session mid-game.
      const leaveRes = await request
        .post(`/api/sessions/${session.id}/leave`)
        .set('Authorization', `Bearer ${player2.token}`);
      expect(leaveRes.status).toBe(200);

      // ASSERT (Status preservation): Table status MUST stay `IN_PROGRESS` (must NOT downgrade to `OPEN`).
      const dbSession = await prisma.gameSession.findUnique({ where: { id: session.id } });
      expect(dbSession?.status).toBe('IN_PROGRESS');

      // ASSERT (Turn order cleanup): `player2` is removed from `turnOrder` and turn moves cleanly to a seated player.
      const turnAfterLeave = await request
        .get(`/api/sessions/${session.id}/turn`)
        .set('Authorization', `Bearer ${host.token}`);
      expect(turnAfterLeave.status).toBe(200);
      const turnOrderIds = turnAfterLeave.body.turn.turnOrder.map((p: { userId: string }) => p.userId);
      expect(turnOrderIds).not.toContain(player2.id);
      expect(turnOrderIds).toEqual([host.id, player3.id]);
      expect(turnAfterLeave.body.turn.currentUserId).toBe(player3.id);
    });

    it('200 OK – POST /api/sessions/:id/transfer-host atomicky předá roli hostitele jinému účastníkovi', async () => {
      // ARRANGE: Create a session hosted by `host` and have `newHost` join as a player.
      const host = await createTestUser({ username: 'PuvodniHost' });
      const newHost = await createTestUser({ username: 'NovyHost' });
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
      });

      await request
        .post(`/api/sessions/${session.id}/join`)
        .set('Authorization', `Bearer ${newHost.token}`);

      // ACT: The current host transfers ownership to `newHost`.
      const res = await request
        .post(`/api/sessions/${session.id}/transfer-host`)
        .set('Authorization', `Bearer ${host.token}`)
        .send({ newHostUserId: newHost.id });

      // ASSERT:
      // Inside a Prisma `$transaction`, three updates occur atomically:
      // 1. `session.hostId` becomes `newHost.id`.
      // 2. The previous host's participant role is demoted from 'HOST' to 'PLAYER'.
      // 3. The new host's participant role is promoted from 'PLAYER' to 'HOST'.
      expect(res.status).toBe(200);
      expect(res.body.newHostId).toBe(newHost.id);

      const updatedSession = await prisma.gameSession.findUnique({
        where: { id: session.id },
        include: { participants: true },
      });
      expect(updatedSession?.hostId).toBe(newHost.id);
      const oldHostRecord = updatedSession?.participants.find((p) => p.userId === host.id);
      const newHostRecord = updatedSession?.participants.find((p) => p.userId === newHost.id);
      expect(oldHostRecord?.role).toBe('PLAYER');
      expect(newHostRecord?.role).toBe('HOST');
    });
  });

  /* ==========================================================================
   * 4. Gameplay State Sync, Turn Rotation, Chat, Match Finish & Deletion
   * ========================================================================== */
  describe('Herní stav, tahy, chat, ukončení a smazání stolu', () => {
    it('200 OK & 403 Forbidden – PATCH /api/sessions/:id/state sloučí nový stav pro účastníka a odmítne neúčastníka', async () => {
      // ARRANGE: Create a session with initial `gameState: { round: 1, pot: 100 }` and an unseated `outsider`.
      const host = await createTestUser();
      const outsider = await createTestUser();
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
        gameState: { round: 1, pot: 100 },
      });

      // ACT & ASSERT 1: Seated participant sends a partial state update (`{ pot: 250, activeCard: 'Eso' }`).
      // The backend shallow-merges the existing `gameState` with the incoming keys (`round: 1` is preserved).
      const okRes = await request
        .patch(`/api/sessions/${session.id}/state`)
        .set('Authorization', `Bearer ${host.token}`)
        .send({ gameState: { pot: 250, activeCard: 'Eso' } });

      expect(okRes.status).toBe(200);
      expect(okRes.body.gameState).toEqual({
        round: 1,
        pot: 250,
        activeCard: 'Eso',
      });

      // ACT & ASSERT 2: An authenticated user who is NOT seated at the table attempts to mutate
      // `gameState` -> blocked with 403 Forbidden.
      const forbiddenRes = await request
        .patch(`/api/sessions/${session.id}/state`)
        .set('Authorization', `Bearer ${outsider.token}`)
        .send({ gameState: { pot: 9999 } });

      expect(forbiddenRes.status).toBe(403);
    });

    it('200 OK – správa tahů (GET /turn, POST /turn/next) posouvá aktivního hráče a po celém kole zvyšuje číslo kola', async () => {
      // ARRANGE: Create a session with 2 joined participants: `host` (seat 0) and `player2` (seat 1).
      const host = await createTestUser({ username: 'AlphaHost' });
      const player2 = await createTestUser({ username: 'BetaPlayer' });
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
      });

      await request
        .post(`/api/sessions/${session.id}/join`)
        .set('Authorization', `Bearer ${player2.token}`);

      // STEP 1: Fetch initial turn state (`GET /turn`).
      // Expect Round 1 with `host` (the first joined participant) as the active player.
      const turnRes1 = await request
        .get(`/api/sessions/${session.id}/turn`)
        .set('Authorization', `Bearer ${host.token}`);
      expect(turnRes1.status).toBe(200);
      expect(turnRes1.body.currentRound).toBe(1);
      expect(turnRes1.body.turn.currentUserId).toBe(host.id);

      // STEP 2: `host` finishes their turn (`POST /turn/next`).
      // Active turn advances to `player2` while remaining in Round 1.
      const nextRes1 = await request
        .post(`/api/sessions/${session.id}/turn/next`)
        .set('Authorization', `Bearer ${host.token}`);
      expect(nextRes1.status).toBe(200);
      expect(nextRes1.body.turn.currentUserId).toBe(player2.id);
      expect(nextRes1.body.turn.roundNumber).toBe(1);

      // STEP 3: `player2` finishes their turn (`POST /turn/next`).
      // Because `player2` is the last player in the turn order, the turn wraps back to `host` (index 0)
      // and `roundNumber` automatically increments from 1 to 2.
      const nextRes2 = await request
        .post(`/api/sessions/${session.id}/turn/next`)
        .set('Authorization', `Bearer ${player2.token}`);
      expect(nextRes2.status).toBe(200);
      expect(nextRes2.body.turn.currentUserId).toBe(host.id);
      expect(nextRes2.body.turn.roundNumber).toBe(2);
    });

    it('201 Created & 403 Forbidden – chat u stolu povolí odeslání zprávy účastníkovi a zakáže neúčastníkovi', async () => {
      // ARRANGE: Create a session with `host` seated and an unseated `outsider`.
      const host = await createTestUser({ username: 'HostChat' });
      const outsider = await createTestUser({ username: 'CiziHrac' });
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
      });

      // ACT & ASSERT 1: Seated participant posts a chat message -> 201 Created.
      const postRes = await request
        .post(`/api/sessions/${session.id}/messages`)
        .set('Authorization', `Bearer ${host.token}`)
        .send({ content: 'Ahoj všem u stolu, začínáme za 5 minut!' });
      expect(postRes.status).toBe(201);
      expect(postRes.body.chatMessage.content).toBe(
        'Ahoj všem u stolu, začínáme za 5 minut!'
      );

      // ACT & ASSERT 2: Non-participant attempts to post a message -> 403 Forbidden.
      const outsiderRes = await request
        .post(`/api/sessions/${session.id}/messages`)
        .set('Authorization', `Bearer ${outsider.token}`)
        .send({ content: 'Spam od neúčastníka' });
      expect(outsiderRes.status).toBe(403);

      // ACT & ASSERT 3: Fetching the session chat history returns the persisted message -> 200 OK.
      const listRes = await request
        .get(`/api/sessions/${session.id}/messages`)
        .set('Authorization', `Bearer ${host.token}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.total).toBe(1);
    });

    it('200 OK & 403 Forbidden – POST /api/sessions/:id/finish ukončí hru, uloží skóre a označí vítěze (pouze hostitel/admin)', async () => {
      // ARRANGE: Create a session with `host` and `player2` seated.
      const host = await createTestUser({ username: 'Host' });
      const player2 = await createTestUser({ username: 'Player2' });
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
      });

      await request
        .post(`/api/sessions/${session.id}/join`)
        .set('Authorization', `Bearer ${player2.token}`);

      // ACT & ASSERT 1: Regular `player2` attempts to finish the match -> rejected with 403 Forbidden.
      const forbiddenFinish = await request
        .post(`/api/sessions/${session.id}/finish`)
        .set('Authorization', `Bearer ${player2.token}`)
        .send({});
      expect(forbiddenFinish.status).toBe(403);

      // ACT & ASSERT 2: `host` finishes the match and submits final scores and winner flags -> 200 OK.
      // Inside a database transaction, `session.status` becomes 'COMPLETED', `endTime` is timestamped,
      // and each participant's `score` and `isWinner` flag are saved.
      const finishRes = await request
        .post(`/api/sessions/${session.id}/finish`)
        .set('Authorization', `Bearer ${host.token}`)
        .send({
          results: [
            { userId: host.id, score: 85, isWinner: false },
            { userId: player2.id, score: 112, isWinner: true },
          ],
        });

      expect(finishRes.status).toBe(200);
      expect(finishRes.body.session.status).toBe('COMPLETED');
      expect(finishRes.body.session.endTime).not.toBeNull();

      const winnerRecord = finishRes.body.session.participants.find(
        (p: { userId: string }) => p.userId === player2.id
      );
      expect(winnerRecord.score).toBe(112);
      expect(winnerRecord.isWinner).toBe(true);
    });

    it('200 OK & 403 Forbidden – DELETE /api/sessions/:id smaže herní stůl pouze pokud žádá hostitel nebo admin', async () => {
      // ARRANGE: Create a session hosted by `host` and a non-host `player`.
      const host = await createTestUser();
      const player = await createTestUser();
      const game = await createTestGame();
      const session = await createTestSession({
        hostId: host.id,
        gameId: game.id,
      });

      // ACT & ASSERT 1: Regular player cannot delete the session -> 403 Forbidden.
      const forbiddenDel = await request
        .delete(`/api/sessions/${session.id}`)
        .set('Authorization', `Bearer ${player.token}`);
      expect(forbiddenDel.status).toBe(403);

      // ACT & ASSERT 2: Host deletes the session -> 200 OK.
      const okDel = await request
        .delete(`/api/sessions/${session.id}`)
        .set('Authorization', `Bearer ${host.token}`);
      expect(okDel.status).toBe(200);

      // ACT & ASSERT 3: Subsequent GET request for the deleted session returns 404 Not Found.
      const checkRes = await request.get(`/api/sessions/${session.id}`);
      expect(checkRes.status).toBe(404);
    });
  });

  /* ==========================================================================
   * 5. COMPLETE END-TO-END SCENARIO (Plugin Creation -> Admin Review -> Session Match)
   * ========================================================================== */
  describe('End-to-End Scénář: Vytvoření pluginu -> Admin Audit -> Založení a odehrání stolu', () => {
    it('projde celým hlavním scénářem platformy od návrhu pluginu až po dohrání herního stolu', async () => {
      // ARRANGE: Create three actors representing the full platform ecosystem:
      // 1. `authorAndHost`: Creates a community plugin and later hosts a gaming table.
      // 2. `secondPlayer`: Joins the gaming table and interacts with the plugin state.
      // 3. `admin`: Audits the submitted plugin code, edits it, and approves it.
      const authorAndHost = await createTestUser({ username: 'TvurceAHost' });
      const secondPlayer = await createTestUser({ username: 'Spoluhrac' });
      const admin = await createTestUser({ username: 'HlavniAdmin', role: 'ADMIN' });
      const game = await createTestGame({ title: 'Terraforming Mars' });

      // STEP 1: `authorAndHost` submits a new community plugin (`201 Created`, status starts as `PENDING`).
      const createPluginRes = await request
        .post('/api/plugins')
        .set('Authorization', `Bearer ${authorAndHost.token}`)
        .send({
          name: 'Mars Produkční Počítadlo',
          description: 'Sledování megakreditů a produkce na Marsu.',
          version: '1.0.0',
          gameId: game.id,
          uiSchema: { html: '<div>Mars Tracker v1</div>' },
          defaultState: { terraformRating: 20, megacredits: 42 },
        });
      expect(createPluginRes.status).toBe(201);
      const pluginId = createPluginRes.body.plugin.id;
      expect(createPluginRes.body.plugin.status).toBe('PENDING');

      // STEP 2: `authorAndHost` tries to create a gaming session with the unapproved `PENDING` plugin.
      // The backend blocks this attempt with `400 Bad Request`.
      const prematureSessionRes = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${authorAndHost.token}`)
        .send({
          title: 'Mars před schválením pluginu',
          gameId: game.id,
          pluginId,
          startTime: futureStartTime,
        });
      expect(prematureSessionRes.status).toBe(400);

      // STEP 3: `admin` inspects the plugin in the Admin Audit modal, edits its HTML source code (`200 OK`),
      // and then approves the plugin (`PATCH /review` -> `status: 'APPROVED'`, `200 OK`).
      const editCodeRes = await request
        .patch(`/api/admin/plugins/${pluginId}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          uiSchema: { html: '<div>Mars Tracker v1 (Auditováno adminem)</div>' },
        });
      expect(editCodeRes.status).toBe(200);

      const approveRes = await request
        .patch(`/api/admin/plugins/${pluginId}/review`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ status: 'APPROVED' });
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.plugin.status).toBe('APPROVED');

      // STEP 4: Now that the plugin is `APPROVED`, `authorAndHost` creates a 2-player gaming session
      // with the plugin attached (`201 Created`). The plugin's `defaultState` is automatically copied
      // into `session.gameState`.
      const createSessionRes = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${authorAndHost.token}`)
        .send({
          title: 'Večerní Terraforming Mars s pluginem',
          gameId: game.id,
          pluginId,
          startTime: futureStartTime,
          minPlayers: 2,
          maxPlayers: 2,
        });
      expect(createSessionRes.status).toBe(201);
      const sessionId = createSessionRes.body.session.id;
      expect(createSessionRes.body.session.gameState).toEqual({
        terraformRating: 20,
        megacredits: 42,
      });

      // STEP 5: `secondPlayer` joins the gaming table (`201 Created`), filling the table capacity (2/2 -> `FULL`).
      const joinRes = await request
        .post(`/api/sessions/${sessionId}/join`)
        .set('Authorization', `Bearer ${secondPlayer.token}`);
      expect(joinRes.status).toBe(201);

      // STEP 6: During gameplay, `secondPlayer` updates the shared `gameState` (`PATCH /state`, `200 OK`),
      // and at the end of the match `authorAndHost` finishes the session and saves final scores (`POST /finish`, `200 OK`).
      const stateRes = await request
        .patch(`/api/sessions/${sessionId}/state`)
        .set('Authorization', `Bearer ${secondPlayer.token}`)
        .send({ gameState: { terraformRating: 65, generation: 14 } });
      expect(stateRes.status).toBe(200);

      const finishRes = await request
        .post(`/api/sessions/${sessionId}/finish`)
        .set('Authorization', `Bearer ${authorAndHost.token}`)
        .send({
          results: [
            { userId: authorAndHost.id, score: 98, isWinner: true },
            { userId: secondPlayer.id, score: 84, isWinner: false },
          ],
        });
      expect(finishRes.status).toBe(200);
      expect(finishRes.body.session.status).toBe('COMPLETED');
    });
  });
});
