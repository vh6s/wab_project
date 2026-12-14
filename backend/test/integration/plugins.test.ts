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
 * INTEGRATION TEST SUITE: COMMUNITY PLUGINS (MINI APPS) & ADMIN AUDIT
 * ============================================================================
 *
 * This test suite verifies the complete end-to-end HTTP lifecycle of community
 * board game plugins (sandboxed HTML/JS Mini Apps) across public, authenticated,
 * and administrator-only routes:
 *
 * 1. `POST   /api/plugins`                – Submitting a new plugin for moderation (`PENDING` by default)
 * 2. `GET    /api/plugins`                – Public catalog listing (strictly returns only `APPROVED` plugins)
 * 3. `GET    /api/plugins/my`             – Author's personal dashboard (returns `PENDING`, `APPROVED`, and `REJECTED`)
 * 4. `GET    /api/plugins/:id`            – Single plugin inspection with access-control enforcement for non-approved plugins
 * 5. `GET    /api/admin/plugins`          – Administrator moderation queue with status filtering and RBAC guard
 * 6. `PATCH  /api/admin/plugins/:id`      – Administrator source code (`uiSchema.html`) and metadata editing during security audit
 * 7. `PATCH  /api/admin/plugins/:id/review` – Administrator approval (`APPROVED`) or rejection (`REJECTED` + mandatory reason)
 *
 * Every test runs against an isolated PostgreSQL database (`boardgames_test`) that is
 * wiped clean before each test via `test/bootstrap.ts`.
 */
describe('Herní pluginy (Plugins API & Admin Audit)', () => {
  /* ==========================================================================
   * 1. POST /api/plugins – Submitting a New Community Plugin
   * ========================================================================== */
  describe('POST /api/plugins (Přidání nového herního pluginu)', () => {
    it('201 Created – úspěšně vytvoří nový herní plugin ve stavu PENDING s HTML kódem a výchozím stavem', async () => {
      // ARRANGE: Create an authenticated regular player and a target board game in the catalog.
      const author = await createTestUser({ username: 'PluginMaker' });
      const game = await createTestGame({ title: 'Catan' });

      // Prepare a valid plugin submission payload containing standalone HTML Mini App source code
      // inside `uiSchema.html` and an initial JSON object inside `defaultState`.
      const payload = {
        name: 'Catan Počítadlo Surovin',
        description: 'Sledování dřeva, cihel, ovcí, obilí a kamene u stolu.',
        version: '1.2.0',
        gameId: game.id,
        uiSchema: {
          html: '<!DOCTYPE html><html><body><h1>Catan Tracker</h1></body></html>',
        },
        defaultState: {
          wood: 0,
          brick: 0,
          sheep: 0,
        },
      };

      // ACT: Send an authenticated POST request with the author's Bearer JWT token.
      const res = await request
        .post('/api/plugins')
        .set('Authorization', `Bearer ${author.token}`)
        .send(payload);

      // ASSERT (HTTP Response): Verify 201 Created status and ensure the newly created plugin
      // is automatically placed into the 'PENDING' moderation state so it cannot be used at
      // public gaming tables until an administrator reviews its code.
      expect(res.status).toBe(201);
      expect(res.body.message).toBeDefined();
      expect(res.body.plugin).toMatchObject({
        name: 'Catan Počítadlo Surovin',
        description: 'Sledování dřeva, cihel, ovcí, obilí a kamene u stolu.',
        version: '1.2.0',
        gameId: game.id,
        authorId: author.id,
        status: 'PENDING',
      });
      expect(res.body.plugin.uiSchema).toEqual(payload.uiSchema);
      expect(res.body.plugin.defaultState).toEqual(payload.defaultState);

      // ASSERT (Database Persistence): Query PostgreSQL directly via Prisma to confirm
      // the record was actually written to the `plugins` table with status 'PENDING'.
      const savedInDb = await prisma.plugin.findUnique({
        where: { id: res.body.plugin.id },
      });
      expect(savedInDb).not.toBeNull();
      expect(savedInDb?.status).toBe('PENDING');
    });

    it('201 Created – pokud není uvedena verze ani výchozí stav, nastaví výchozí verzi 1.0.0', async () => {
      // ARRANGE: Create a test user and board game.
      const author = await createTestUser();
      const game = await createTestGame({ title: 'Kostky' });

      // ACT: Submit a minimal valid plugin payload omitting optional `version` and `defaultState` fields.
      const res = await request
        .post('/api/plugins')
        .set('Authorization', `Bearer ${author.token}`)
        .send({
          name: 'Jednoduché kostky',
          gameId: game.id,
          uiSchema: { html: '<div>Kostky</div>' },
        });

      // ASSERT: The Zod validation schema (`createPluginSchema`) and controller should default
      // `version` to '1.0.0' and `status` to 'PENDING'.
      expect(res.status).toBe(201);
      expect(res.body.plugin.version).toBe('1.0.0');
      expect(res.body.plugin.status).toBe('PENDING');
    });

    it('400 Bad Request – selže validace, pokud je název pluginu kratší než 3 znaky', async () => {
      // ARRANGE: Create an authenticated user and a valid game.
      const author = await createTestUser();
      const game = await createTestGame();

      // ACT: Attempt to create a plugin whose `name` is only 2 characters long ('AB'),
      // violating the `.min(3)` constraint in `createPluginSchema`.
      const res = await request
        .post('/api/plugins')
        .set('Authorization', `Bearer ${author.token}`)
        .send({
          name: 'AB',
          gameId: game.id,
          uiSchema: { html: '<div>Test</div>' },
        });

      // ASSERT: The `validate` middleware must intercept the request before reaching the controller,
      // returning 400 Bad Request with structured field-level error details for `name`.
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid input payload.');
      expect(res.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'name' }),
        ])
      );
    });

    it('400 Bad Request – selže validace, pokud verze neodpovídá sémantickému formátu X.Y.Z', async () => {
      // ARRANGE: Create an authenticated user and a valid game.
      const author = await createTestUser();
      const game = await createTestGame();

      // ACT: Submit a version string ('v1.0-beta') that does not match the strict semantic
      // versioning regular expression `/^\d+\.\d+\.\d+$/` (e.g., 1.0.0).
      const res = await request
        .post('/api/plugins')
        .set('Authorization', `Bearer ${author.token}`)
        .send({
          name: 'Plugin se špatnou verzí',
          version: 'v1.0-beta',
          gameId: game.id,
          uiSchema: { html: '<div>Test</div>' },
        });

      // ASSERT: Expect 400 Bad Request pointing specifically to the invalid `version` field.
      expect(res.status).toBe(400);
      expect(res.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'version' }),
        ])
      );
    });

    it('400 Bad Request – selže validace, pokud chybí objekt uiSchema nebo gameId není platné UUID', async () => {
      // ARRANGE: Create an authenticated user.
      const author = await createTestUser();

      // ACT: Send a malformed payload where `gameId` is not a valid UUID and the required
      // `uiSchema` object is completely omitted.
      const res = await request
        .post('/api/plugins')
        .set('Authorization', `Bearer ${author.token}`)
        .send({
          name: 'Neúplný plugin',
          gameId: 'neni-platne-uuid',
        });

      // ASSERT: Expect 400 Bad Request with at least 2 validation error entries (`gameId` and `uiSchema`).
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid input payload.');
      expect(res.body.details.length).toBeGreaterThanOrEqual(2);
    });

    it('401 Unauthorized – odmítne požadavek nepřihlášeného uživatele (chybí Bearer token)', async () => {
      // ARRANGE: Create a board game, but do not attach any `Authorization` header.
      const game = await createTestGame();

      // ACT: Attempt to submit a plugin anonymously.
      const res = await request.post('/api/plugins').send({
        name: 'Nepřihlášený pokus',
        gameId: game.id,
        uiSchema: { html: '<div>Test</div>' },
      });

      // ASSERT: The `authenticate` middleware must reject the request with 401 Unauthorized.
      expect(res.status).toBe(401);
      expect(res.body.error).toContain('Missing Bearer authorization header');
    });

    it('403 Forbidden – odmítne vytvoření pluginu, pokud je účet uživatele zabanován', async () => {
      // ARRANGE: Create a user whose account has been suspended by an administrator (`isBanned: true`),
      // even though their previously issued JWT token has not expired yet.
      const bannedUser = await createTestUser({
        isBanned: true,
        banReason: 'Porušení pravidel komunity',
      });
      const game = await createTestGame();

      // ACT: Attempt to create a plugin using the banned user's valid JWT token.
      const res = await request
        .post('/api/plugins')
        .set('Authorization', `Bearer ${bannedUser.token}`)
        .send({
          name: 'Plugin od zabanovaného',
          gameId: game.id,
          uiSchema: { html: '<div>Test</div>' },
        });

      // ASSERT: The `authenticate` middleware queries `prisma.user.findUnique` on every protected
      // request, detects `isBanned === true`, and blocks access with 403 Forbidden.
      expect(res.status).toBe(403);
      expect(res.body.error).toContain('suspended');
    });

    it('404 Not Found – vrátí chybu, pokud cílová desková hra (gameId) v katalogu neexistuje', async () => {
      // ARRANGE: Create an authenticated user and generate a random syntactically valid UUID
      // that does not correspond to any record in the `games` table.
      const author = await createTestUser();
      const nonExistentGameId = randomUUID();

      // ACT: Submit a plugin referencing the non-existent `gameId`.
      const res = await request
        .post('/api/plugins')
        .set('Authorization', `Bearer ${author.token}`)
        .send({
          name: 'Plugin pro neexistující hru',
          gameId: nonExistentGameId,
          uiSchema: { html: '<div>Test</div>' },
        });

      // ASSERT: The controller checks whether the target game exists before inserting the plugin
      // and returns 404 Not Found instead of throwing a raw foreign-key constraint error.
      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Selected board game does not exist.');
    });
  });

  /* ==========================================================================
   * 2. GET /api/plugins – Public Catalog of Approved Plugins
   * ========================================================================== */
  describe('GET /api/plugins (Veřejný katalog schválených pluginů)', () => {
    it('200 OK – vrátí výhradně schválené (APPROVED) pluginy a skryje PENDING i REJECTED', async () => {
      // ARRANGE: Seed the database with three plugins in different moderation states:
      // one APPROVED, one PENDING, and one REJECTED.
      const author = await createTestUser();
      const game = await createTestGame({ title: 'Dune: Imperium' });

      await createTestPlugin({
        gameId: game.id,
        authorId: author.id,
        name: 'Schválený Dune Plugin',
        status: 'APPROVED',
      });
      await createTestPlugin({
        gameId: game.id,
        authorId: author.id,
        name: 'Čekající Dune Plugin',
        status: 'PENDING',
      });
      await createTestPlugin({
        gameId: game.id,
        authorId: author.id,
        name: 'Zamítnutý Dune Plugin',
        status: 'REJECTED',
        rejectionReason: 'Chyba v kódu',
      });

      // ACT: Fetch the public plugin catalog without authentication.
      const res = await request.get('/api/plugins');

      // ASSERT: Only the 'APPROVED' plugin may be exposed in the public catalog.
      // Unreviewed ('PENDING') and rejected ('REJECTED') plugins must remain hidden.
      expect(res.status).toBe(200);
      expect(res.body.total).toBe(1);
      expect(res.body.plugins).toHaveLength(1);
      expect(res.body.plugins[0].name).toBe('Schválený Dune Plugin');
      expect(res.body.plugins[0].status).toBe('APPROVED');
    });

    it('200 OK – filtruje schválené pluginy podle gameId a vyhledávacího dotazu search', async () => {
      // ARRANGE: Create two distinct board games and attach an approved plugin to each one.
      const author = await createTestUser();
      const game1 = await createTestGame({ title: 'Terraforming Mars' });
      const game2 = await createTestGame({ title: 'Karak' });

      await createTestPlugin({
        gameId: game1.id,
        authorId: author.id,
        name: 'Mars Produkční Deska',
        status: 'APPROVED',
      });
      await createTestPlugin({
        gameId: game2.id,
        authorId: author.id,
        name: 'Karak Životy Hrdinů',
        status: 'APPROVED',
      });

      // ACT & ASSERT 1: Filter the catalog by `gameId` (used when creating a new session for a specific game).
      const byGameRes = await request.get('/api/plugins').query({ gameId: game1.id });
      expect(byGameRes.status).toBe(200);
      expect(byGameRes.body.plugins).toHaveLength(1);
      expect(byGameRes.body.plugins[0].name).toBe('Mars Produkční Deska');

      // ACT & ASSERT 2: Filter the catalog by case-insensitive `search` substring.
      const bySearchRes = await request.get('/api/plugins').query({ search: 'Karak' });
      expect(bySearchRes.status).toBe(200);
      expect(bySearchRes.body.plugins).toHaveLength(1);
      expect(bySearchRes.body.plugins[0].name).toBe('Karak Životy Hrdinů');
    });

    it('200 OK – podporuje stránkování schválených pluginů pomocí limit a offset', async () => {
      const author = await createTestUser();
      const game = await createTestGame({ title: 'Scythe' });

      await createTestPlugin({
        gameId: game.id,
        authorId: author.id,
        name: 'Plugin A',
        status: 'APPROVED',
      });
      await createTestPlugin({
        gameId: game.id,
        authorId: author.id,
        name: 'Plugin B',
        status: 'APPROVED',
      });
      await createTestPlugin({
        gameId: game.id,
        authorId: author.id,
        name: 'Plugin C',
        status: 'APPROVED',
      });

      const page1 = await request.get('/api/plugins').query({ limit: 2, offset: 0 });
      expect(page1.status).toBe(200);
      expect(page1.body.total).toBe(3);
      expect(page1.body.plugins).toHaveLength(2);
      expect(page1.body.pagination).toEqual({
        total: 3,
        limit: 2,
        offset: 0,
        hasMore: true,
      });

      const page2 = await request.get('/api/plugins').query({ limit: 2, offset: 2 });
      expect(page2.status).toBe(200);
      expect(page2.body.total).toBe(3);
      expect(page2.body.plugins).toHaveLength(1);
      expect(page2.body.pagination).toEqual({
        total: 3,
        limit: 2,
        offset: 2,
        hasMore: false,
      });
    });

    it('400 Bad Request – odmítne neplatné parametry stránkování (limit/offset)', async () => {
      const invalidLimit = await request.get('/api/plugins').query({ limit: 0 });
      expect(invalidLimit.status).toBe(400);

      const invalidOffset = await request.get('/api/plugins').query({ offset: -1 });
      expect(invalidOffset.status).toBe(400);
    });
  });

  /* ==========================================================================
   * 3. GET /api/plugins/my – Author's Personal Submitted Plugins
   * ========================================================================== */
  describe('GET /api/plugins/my (Vlastní odeslané pluginy autora)', () => {
    it('200 OK – vrátí všechny pluginy přihlášeného autora ve všech stavech (PENDING, APPROVED, REJECTED)', async () => {
      // ARRANGE: Create two different authors. Author 1 has one PENDING and one REJECTED plugin.
      // Author 2 has an APPROVED plugin.
      const author1 = await createTestUser({ username: 'Autor1' });
      const author2 = await createTestUser({ username: 'Autor2' });
      const game = await createTestGame();

      await createTestPlugin({
        gameId: game.id,
        authorId: author1.id,
        name: 'Můj čekající plugin',
        status: 'PENDING',
      });
      await createTestPlugin({
        gameId: game.id,
        authorId: author1.id,
        name: 'Můj zamítnutý plugin',
        status: 'REJECTED',
        rejectionReason: 'Chybí responsivita',
      });
      await createTestPlugin({
        gameId: game.id,
        authorId: author2.id,
        name: 'Cizí schválený plugin',
        status: 'APPROVED',
      });

      // ACT: Request `/api/plugins/my` authenticated as Author 1.
      const res = await request
        .get('/api/plugins/my')
        .set('Authorization', `Bearer ${author1.token}`);

      // ASSERT: Author 1 receives all of their own plugins (regardless of whether they are
      // PENDING or REJECTED) so they can track moderation progress and read rejection feedback,
      // while Author 2's plugin is excluded.
      expect(res.status).toBe(200);
      expect(res.body.total).toBe(2);
      expect(res.body.plugins.map((p: { name: string }) => p.name)).toEqual(
        expect.arrayContaining(['Můj čekající plugin', 'Můj zamítnutý plugin'])
      );
    });

    it('401 Unauthorized – odmítne přístup bez přihlášení', async () => {
      // ACT & ASSERT: Calling `/api/plugins/my` without a Bearer token must return 401 Unauthorized.
      const res = await request.get('/api/plugins/my');
      expect(res.status).toBe(401);
    });
  });

  /* ==========================================================================
   * 4. GET /api/plugins/:id – Plugin Detail & Visibility Access Control
   * ========================================================================== */
  describe('GET /api/plugins/:id (Detail pluginu a oprávnění)', () => {
    it('200 OK – schválený (APPROVED) plugin je veřejně přístupný i nepřihlášenému návštěvníkovi', async () => {
      // ARRANGE: Create an approved plugin in the database.
      const author = await createTestUser();
      const game = await createTestGame();
      const approvedPlugin = await createTestPlugin({
        gameId: game.id,
        authorId: author.id,
        name: 'Veřejný Plugin',
        status: 'APPROVED',
      });

      // ACT: Request the plugin detail without an Authorization header.
      const res = await request.get(`/api/plugins/${approvedPlugin.id}`);

      // ASSERT: Approved plugins are publicly viewable by anyone (200 OK).
      expect(res.status).toBe(200);
      expect(res.body.plugin.id).toBe(approvedPlugin.id);
      expect(res.body.plugin.name).toBe('Veřejný Plugin');
    });

    it('403 Forbidden – neschválený (PENDING) plugin není přístupný nepřihlášenému ani cizímu hráči', async () => {
      // ARRANGE: Create a plugin in 'PENDING' state owned by `author`, plus an unrelated `otherUser`.
      const author = await createTestUser();
      const otherUser = await createTestUser();
      const game = await createTestGame();
      const pendingPlugin = await createTestPlugin({
        gameId: game.id,
        authorId: author.id,
        status: 'PENDING',
      });

      // ACT & ASSERT 1: Unauthenticated guest attempting to fetch the pending plugin is blocked (403 Forbidden).
      const guestRes = await request.get(`/api/plugins/${pendingPlugin.id}`);
      expect(guestRes.status).toBe(403);

      // ACT & ASSERT 2: Another logged-in regular user (neither the author nor an ADMIN)
      // attempting to fetch the pending plugin is also blocked (403 Forbidden).
      const otherRes = await request
        .get(`/api/plugins/${pendingPlugin.id}`)
        .set('Authorization', `Bearer ${otherUser.token}`);
      expect(otherRes.status).toBe(403);
    });

    it('200 OK – autor pluginu i administrátor si mohou zobrazit detail PENDING nebo REJECTED pluginu', async () => {
      // ARRANGE: Create a pending plugin owned by `author`, and create an `ADMIN` user.
      const author = await createTestUser();
      const admin = await createTestUser({ role: 'ADMIN' });
      const game = await createTestGame();
      const pendingPlugin = await createTestPlugin({
        gameId: game.id,
        authorId: author.id,
        status: 'PENDING',
      });

      // ACT & ASSERT 1: Through the `optionalAuthenticate` middleware, the plugin's author
      // is identified and allowed to preview their own unapproved plugin (200 OK).
      const authorRes = await request
        .get(`/api/plugins/${pendingPlugin.id}`)
        .set('Authorization', `Bearer ${author.token}`);
      expect(authorRes.status).toBe(200);
      expect(authorRes.body.plugin.id).toBe(pendingPlugin.id);

      // ACT & ASSERT 2: An administrator is also allowed to fetch the unapproved plugin
      // to perform a security audit (200 OK).
      const adminRes = await request
        .get(`/api/plugins/${pendingPlugin.id}`)
        .set('Authorization', `Bearer ${admin.token}`);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.plugin.id).toBe(pendingPlugin.id);
    });

    it('404 Not Found – vrátí 404 pro neexistující ID pluginu', async () => {
      // ACT & ASSERT: Requesting a random non-existent UUID returns 404 Not Found.
      const res = await request.get(`/api/plugins/${randomUUID()}`);
      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Plugin not found.');
    });
  });

  /* ==========================================================================
   * 5. Admin Audit, Source Code Editing & Moderation Review (/api/admin/plugins)
   * ========================================================================== */
  describe('Admin Audit & Schvalování (/api/admin/plugins)', () => {
    it('200 OK – GET /api/admin/plugins vrátí administrátorovi frontu pluginů s možností filtrace podle stavu', async () => {
      // ARRANGE: Create an administrator, an author, and two plugins (one PENDING, one APPROVED).
      const admin = await createTestUser({ role: 'ADMIN' });
      const author = await createTestUser();
      const game = await createTestGame();

      await createTestPlugin({ gameId: game.id, authorId: author.id, name: 'P1', status: 'PENDING' });
      await createTestPlugin({ gameId: game.id, authorId: author.id, name: 'P2', status: 'APPROVED' });

      // ACT: Query `/api/admin/plugins?status=PENDING` with an ADMIN token.
      const pendingRes = await request
        .get('/api/admin/plugins')
        .query({ status: 'PENDING' })
        .set('Authorization', `Bearer ${admin.token}`);

      // ASSERT: The admin endpoint returns the filtered moderation queue containing 'P1'.
      expect(pendingRes.status).toBe(200);
      expect(pendingRes.body.total).toBe(1);
      expect(pendingRes.body.plugins[0].name).toBe('P1');
    });

    it('403 Forbidden – běžný uživatel (USER) nemá přístup do administrace pluginů', async () => {
      // ARRANGE: Create a standard non-admin user (`role: 'USER'`).
      const regularUser = await createTestUser({ role: 'USER' });

      // ACT: Attempt to access the admin moderation queue with a regular user token.
      const res = await request
        .get('/api/admin/plugins')
        .set('Authorization', `Bearer ${regularUser.token}`);

      // ASSERT: The `authorize(['ADMIN'])` RBAC middleware blocks the request with 403 Forbidden.
      expect(res.status).toBe(403);
    });

    it('200 OK – PATCH /api/admin/plugins/:id umožní administrátorovi upravit HTML kód pluginu v auditu', async () => {
      // ARRANGE: Create a pending plugin containing initial HTML code that needs sanitization/fixing
      // by an administrator during the Admin Security Audit.
      const admin = await createTestUser({ role: 'ADMIN' });
      const author = await createTestUser();
      const game = await createTestGame();
      const plugin = await createTestPlugin({
        gameId: game.id,
        authorId: author.id,
        status: 'PENDING',
        uiSchema: { html: '<div>Původní kód s chybou</div>' },
      });

      const updatedHtml = '<!DOCTYPE html><html><body><div>Opravený bezpečný kód</div></body></html>';

      // ACT: Administrator sends a PATCH request updating `uiSchema.html` and bumping `version` to '1.0.1'.
      const res = await request
        .patch(`/api/admin/plugins/${plugin.id}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          uiSchema: { html: updatedHtml },
          version: '1.0.1',
        });

      // ASSERT: The plugin's HTML code and version are updated in the database and returned with 200 OK.
      expect(res.status).toBe(200);
      expect(res.body.plugin.version).toBe('1.0.1');
      expect(res.body.plugin.uiSchema).toEqual({ html: updatedHtml });
    });

    it('404 Not Found – PATCH /api/admin/plugins/:id vrátí 404 pro neexistující plugin', async () => {
      // ARRANGE: Create an administrator account.
      const admin = await createTestUser({ role: 'ADMIN' });

      // ACT & ASSERT: Attempting to edit a non-existent plugin UUID returns 404 Not Found.
      const res = await request
        .patch(`/api/admin/plugins/${randomUUID()}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ name: 'Nový název' });

      expect(res.status).toBe(404);
    });

    it('200 OK – PATCH /api/admin/plugins/:id/review schválí plugin (status -> APPROVED)', async () => {
      // ARRANGE: Create a pending plugin awaiting moderation.
      const admin = await createTestUser({ role: 'ADMIN' });
      const author = await createTestUser();
      const game = await createTestGame();
      const plugin = await createTestPlugin({
        gameId: game.id,
        authorId: author.id,
        status: 'PENDING',
      });

      // ACT: Administrator approves the plugin (`status: 'APPROVED'`).
      const res = await request
        .patch(`/api/admin/plugins/${plugin.id}/review`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ status: 'APPROVED' });

      // ASSERT: Status transitions to 'APPROVED' and `rejectionReason` is cleared (`null`).
      expect(res.status).toBe(200);
      expect(res.body.plugin.status).toBe('APPROVED');
      expect(res.body.plugin.rejectionReason).toBeNull();
    });

    it('200 OK – PATCH /api/admin/plugins/:id/review zamítne plugin (status -> REJECTED) s uložením důvodu', async () => {
      // ARRANGE: Create a pending plugin awaiting moderation.
      const admin = await createTestUser({ role: 'ADMIN' });
      const author = await createTestUser();
      const game = await createTestGame();
      const plugin = await createTestPlugin({
        gameId: game.id,
        authorId: author.id,
        status: 'PENDING',
      });

      // ACT: Administrator rejects the plugin and provides a clear `rejectionReason` for the author.
      const res = await request
        .patch(`/api/admin/plugins/${plugin.id}/review`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          status: 'REJECTED',
          rejectionReason: 'Plugin neobsahuje integraci s window.Deskoverz SDK.',
        });

      // ASSERT: Status transitions to 'REJECTED' and the explanation is persisted in `rejectionReason`.
      expect(res.status).toBe(200);
      expect(res.body.plugin.status).toBe('REJECTED');
      expect(res.body.plugin.rejectionReason).toBe(
        'Plugin neobsahuje integraci s window.Deskoverz SDK.'
      );
    });

    it('400 Bad Request – zamítnutí pluginu bez uvedení důvodu (rejectionReason) selže validací', async () => {
      // ARRANGE: Create a pending plugin awaiting moderation.
      const admin = await createTestUser({ role: 'ADMIN' });
      const author = await createTestUser();
      const game = await createTestGame();
      const plugin = await createTestPlugin({
        gameId: game.id,
        authorId: author.id,
        status: 'PENDING',
      });

      // ACT: Administrator attempts to reject the plugin (`status: 'REJECTED'`) without providing
      // a `rejectionReason` (which is required by the custom `.refine()` rule in `reviewPluginSchema`).
      const res = await request
        .patch(`/api/admin/plugins/${plugin.id}/review`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ status: 'REJECTED' });

      // ASSERT: Validation fails with 400 Bad Request so authors never receive unexplained rejections.
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid input payload.');
    });

    it('404 Not Found – pokus o schválení neexistujícího pluginu vrátí 404', async () => {
      // ARRANGE: Create an administrator account.
      const admin = await createTestUser({ role: 'ADMIN' });

      // ACT & ASSERT: Attempting to review a non-existent plugin UUID returns 404 Not Found.
      const res = await request
        .patch(`/api/admin/plugins/${randomUUID()}/review`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ status: 'APPROVED' });

      expect(res.status).toBe(404);
    });
  });
});
