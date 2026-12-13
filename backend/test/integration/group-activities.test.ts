import { describe, expect, it } from 'vitest';
import { prisma } from '../../src/db.js';
import request from '../request.js';
import { createTestGame, createTestUser } from '../helpers.js';

async function createGroup(
  token: string,
  input: { name: string; visibility?: 'PUBLIC' | 'PRIVATE'; passcode?: string }
) {
  return request
    .post('/api/groups')
    .set('Authorization', `Bearer ${token}`)
    .send(input);
}

async function joinGroup(token: string, groupId: string, passcode?: string) {
  return request
    .post(`/api/groups/${groupId}/join`)
    .set('Authorization', `Bearer ${token}`)
    .send(passcode ? { passcode } : {});
}

describe('Group Activities Integration (Tables, Tournaments, Chat & Notifications)', () => {
  describe('Group-scoped Game Sessions', () => {
    it('allows any joined member to create an open or members-only session in a public group', async () => {
      const owner = await createTestUser({ username: 'ClubOwner' });
      const member = await createTestUser({ username: 'ClubMember' });
      const outsider = await createTestUser({ username: 'Outsider' });
      const game = await createTestGame({ title: 'Brass: Birmingham' });

      const groupRes = await createGroup(owner.token, { name: 'Brno Euro Club', visibility: 'PUBLIC' });
      const groupId = groupRes.body.group.id as string;
      await joinGroup(member.token, groupId);

      // Member creates an OPEN table tagged with the public group
      const openRes = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${member.token}`)
        .send({
          title: 'Open Club Brass Night',
          gameId: game.id,
          startTime: new Date(Date.now() + 3600_000).toISOString(),
          groupId,
          isPublic: true,
        });

      expect(openRes.status).toBe(201);
      expect(openRes.body.session.groupId).toBe(groupId);
      expect(openRes.body.session.isPublic).toBe(true);
      expect(openRes.body.session.group).toEqual(
        expect.objectContaining({ id: groupId, name: 'Brno Euro Club', visibility: 'PUBLIC' })
      );

      // Member creates a MEMBERS-ONLY table inside the public group
      const membersOnlyRes = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${member.token}`)
        .send({
          title: 'Members Only Brass',
          gameId: game.id,
          startTime: new Date(Date.now() + 7200_000).toISOString(),
          groupId,
          isPublic: false,
        });

      expect(membersOnlyRes.status).toBe(201);
      expect(membersOnlyRes.body.session.groupId).toBe(groupId);
      expect(membersOnlyRes.body.session.isPublic).toBe(false);

      // Global feed includes open group table (with group badge), excludes members-only table
      const globalList = await request.get('/api/sessions');
      expect(globalList.status).toBe(200);
      const globalIds = globalList.body.sessions.map((s: { id: string }) => s.id);
      expect(globalIds).toContain(openRes.body.session.id);
      expect(globalIds).not.toContain(membersOnlyRes.body.session.id);

      // Scope=my-groups shows BOTH open & members-only group tables to the owner
      const myGroupsFeed = await request
        .get('/api/sessions?scope=my-groups')
        .set('Authorization', `Bearer ${owner.token}`);
      expect(myGroupsFeed.status).toBe(200);
      const myGroupSessionIds = myGroupsFeed.body.sessions.map((s: { id: string }) => s.id);
      expect(myGroupSessionIds).toContain(openRes.body.session.id);
      expect(myGroupSessionIds).toContain(membersOnlyRes.body.session.id);

      // Outsider sees only open table on group endpoint, member sees both
      const outsiderGroupSessions = await request
        .get(`/api/groups/${groupId}/sessions`)
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(outsiderGroupSessions.status).toBe(200);
      expect(outsiderGroupSessions.body.sessions.map((s: { id: string }) => s.id)).toEqual([
        openRes.body.session.id,
      ]);

      const memberGroupSessions = await request
        .get(`/api/groups/${groupId}/sessions`)
        .set('Authorization', `Bearer ${owner.token}`);
      expect(memberGroupSessions.status).toBe(200);
      expect(memberGroupSessions.body.sessions).toHaveLength(2);

      // Outsider CAN join open group table
      const openJoin = await request
        .post(`/api/sessions/${openRes.body.session.id}/join`)
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(openJoin.status).toBe(201);

      // Outsider hitting members-only table of PUBLIC group gets structured 403 gate (by ID & invite code)
      const gateById = await request
        .get(`/api/sessions/${membersOnlyRes.body.session.id}`)
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(gateById.status).toBe(403);
      expect(gateById.body.code).toBe('GROUP_MEMBERS_ONLY');
      expect(gateById.body.group).toEqual({ id: groupId, name: 'Brno Euro Club' });

      const gateByCode = await request
        .get(`/api/sessions/${membersOnlyRes.body.session.inviteCode}`)
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(gateByCode.status).toBe(403);
      expect(gateByCode.body.code).toBe('GROUP_MEMBERS_ONLY');

      const blockedJoin = await request
        .post(`/api/sessions/${membersOnlyRes.body.session.id}/join`)
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(blockedJoin.status).toBe(403);
      expect(blockedJoin.body.code).toBe('GROUP_MEMBERS_ONLY');

      // Group owner CAN view & join the members-only table
      const ownerJoin = await request
        .post(`/api/sessions/${membersOnlyRes.body.session.id}/join`)
        .set('Authorization', `Bearer ${owner.token}`);
      expect(ownerJoin.status).toBe(201);
    });

    it('forces private group sessions to members-only and hides them with 404 from non-members', async () => {
      const owner = await createTestUser();
      const outsider = await createTestUser();
      const game = await createTestGame();

      const groupRes = await createGroup(owner.token, {
        name: 'Secret Strategists',
        visibility: 'PRIVATE',
        passcode: 'secret123',
      });
      const groupId = groupRes.body.group.id as string;

      // Even if isPublic: true is passed, private group forces isPublic: false
      const sessionRes = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: 'Secret Session',
          gameId: game.id,
          startTime: new Date(Date.now() + 3600_000).toISOString(),
          groupId,
          isPublic: true,
        });

      expect(sessionRes.status).toBe(201);
      expect(sessionRes.body.session.isPublic).toBe(false);

      // Not in global feed
      const globalList = await request.get('/api/sessions');
      expect(globalList.body.sessions).toHaveLength(0);

      // Outsider gets 404 (no private group name leak!)
      const outsiderGet = await request
        .get(`/api/sessions/${sessionRes.body.session.id}`)
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(outsiderGet.status).toBe(404);
      expect(JSON.stringify(outsiderGet.body)).not.toContain('Secret Strategists');

      const outsiderJoin = await request
        .post(`/api/sessions/${sessionRes.body.session.id}/join`)
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(outsiderJoin.status).toBe(404);

      const outsiderList = await request
        .get(`/api/groups/${groupId}/sessions`)
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(outsiderList.status).toBe(403);
    });

    it('rejects session creation for a group if user is not a member or group does not exist', async () => {
      const owner = await createTestUser();
      const outsider = await createTestUser();
      const game = await createTestGame();
      const groupRes = await createGroup(owner.token, { name: 'Closed Table Group' });

      const forbidden = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${outsider.token}`)
        .send({
          title: 'Unauthorized Table',
          gameId: game.id,
          startTime: new Date(Date.now() + 3600_000).toISOString(),
          groupId: groupRes.body.group.id,
        });
      expect(forbidden.status).toBe(403);

      const notFound = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: 'Ghost Group Table',
          gameId: game.id,
          startTime: new Date(Date.now() + 3600_000).toISOString(),
          groupId: '00000000-0000-4000-8000-000000000000',
        });
      expect(notFound.status).toBe(404);
    });
  });

  describe('Group-scoped Tournaments', () => {
    it('supports open & members-only group tournaments, visibility gates, and my-groups filter', async () => {
      const owner = await createTestUser({ username: 'TourneyOwner' });
      const member = await createTestUser({ username: 'TourneyMember' });
      const outsider = await createTestUser({ username: 'TourneyOutsider' });
      const game = await createTestGame({ title: 'Catan' });

      const publicGroup = await createGroup(owner.token, { name: 'Catan Club', visibility: 'PUBLIC' });
      const publicGroupId = publicGroup.body.group.id as string;
      await joinGroup(member.token, publicGroupId);

      const privateGroup = await createGroup(owner.token, {
        name: 'VIP Catan',
        visibility: 'PRIVATE',
        passcode: 'vip12345',
      });
      const privateGroupId = privateGroup.body.group.id as string;

      // Member creates an open public-group tournament
      const openTourney = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${member.token}`)
        .send({
          title: 'Catan Open Cup',
          gameId: game.id,
          startTime: new Date(Date.now() + 86400_000).toISOString(),
          groupId: publicGroupId,
          isPublic: true,
        });
      expect(openTourney.status).toBe(201);
      expect(openTourney.body.tournament.group).toEqual(
        expect.objectContaining({ id: publicGroupId, name: 'Catan Club' })
      );
      expect(openTourney.body.tournament.isPublic).toBe(true);

      // Member creates a members-only tournament in public group
      const membersOnlyTourney = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${member.token}`)
        .send({
          title: 'Catan Club Championship',
          gameId: game.id,
          startTime: new Date(Date.now() + 172800_000).toISOString(),
          groupId: publicGroupId,
          isPublic: false,
        });
      expect(membersOnlyTourney.status).toBe(201);
      expect(membersOnlyTourney.body.tournament.isPublic).toBe(false);

      // Owner creates a tournament in private group (forced isPublic: false)
      const privateTourney = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: 'VIP Secret Cup',
          gameId: game.id,
          startTime: new Date(Date.now() + 259200_000).toISOString(),
          groupId: privateGroupId,
          isPublic: true,
        });
      expect(privateTourney.status).toBe(201);
      expect(privateTourney.body.tournament.isPublic).toBe(false);

      // Global list only shows the open one
      const globalRes = await request.get('/api/tournaments');
      expect(globalRes.status).toBe(200);
      expect(globalRes.body.items.map((t: { id: string }) => t.id)).toEqual([
        openTourney.body.tournament.id,
      ]);

      // scope=my-groups shows all 3 for owner (who is in both groups)
      const ownerMyGroups = await request
        .get('/api/tournaments?scope=my-groups')
        .set('Authorization', `Bearer ${owner.token}`);
      expect(ownerMyGroups.status).toBe(200);
      expect(ownerMyGroups.body.items).toHaveLength(3);

      // Outsider hits members-only public group tournament -> 403 GROUP_MEMBERS_ONLY
      const publicGate = await request
        .get(`/api/tournaments/${membersOnlyTourney.body.tournament.id}`)
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(publicGate.status).toBe(403);
      expect(publicGate.body.code).toBe('GROUP_MEMBERS_ONLY');
      expect(publicGate.body.group).toEqual({ id: publicGroupId, name: 'Catan Club' });

      const publicRegBlocked = await request
        .post(`/api/tournaments/${membersOnlyTourney.body.tournament.id}/register`)
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(publicRegBlocked.status).toBe(403);
      expect(publicRegBlocked.body.code).toBe('GROUP_MEMBERS_ONLY');

      // Outsider hits private group tournament -> 404 (no leak)
      const privateGate = await request
        .get(`/api/tournaments/${privateTourney.body.tournament.id}`)
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(privateGate.status).toBe(404);
      expect(JSON.stringify(privateGate.body)).not.toContain('VIP Catan');

      const privateRegBlocked = await request
        .post(`/api/tournaments/${privateTourney.body.tournament.id}/register`)
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(privateRegBlocked.status).toBe(404);

      // Member CAN register for members-only public group tournament
      const ownerReg = await request
        .post(`/api/tournaments/${membersOnlyTourney.body.tournament.id}/register`)
        .set('Authorization', `Bearer ${owner.token}`);
      expect(ownerReg.status).toBe(201);

      // Group tournaments endpoint
      const groupTourneys = await request
        .get(`/api/groups/${publicGroupId}/tournaments`)
        .set('Authorization', `Bearer ${owner.token}`);
      expect(groupTourneys.status).toBe(200);
      expect(groupTourneys.body.tournaments).toHaveLength(2);
    });
  });

  describe('Group Chat Announcements & Generalized Notifications', () => {
    it('auto-posts chat announcements and notifies other group members on table & tournament creation', async () => {
      const owner = await createTestUser({ username: 'HostAlice' });
      const member = await createTestUser({ username: 'PlayerBob' });
      const game = await createTestGame({ title: 'Dune: Imperium' });

      const groupRes = await createGroup(owner.token, { name: 'Arrakis Club' });
      const groupId = groupRes.body.group.id as string;
      await joinGroup(member.token, groupId);

      // Owner creates a group table
      const sessionRes = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: 'Dune Friday Night',
          gameId: game.id,
          startTime: new Date(Date.now() + 3600_000).toISOString(),
          groupId,
        });
      expect(sessionRes.status).toBe(201);

      // Member creates a group tournament
      const tourneyRes = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${member.token}`)
        .send({
          title: 'Arrakis Championship',
          gameId: game.id,
          startTime: new Date(Date.now() + 86400_000).toISOString(),
          groupId,
        });
      expect(tourneyRes.status).toBe(201);

      // Group chat contains both announcement messages with linked IDs
      const messagesRes = await request
        .get(`/api/groups/${groupId}/messages`)
        .set('Authorization', `Bearer ${owner.token}`);
      expect(messagesRes.status).toBe(200);
      expect(messagesRes.body.messages).toEqual([
        expect.objectContaining({
          type: 'SESSION_CREATED',
          sessionId: sessionRes.body.session.id,
          senderId: owner.id,
        }),
        expect.objectContaining({
          type: 'TOURNAMENT_CREATED',
          tournamentId: tourneyRes.body.tournament.id,
          senderId: member.id,
        }),
      ]);

      // Member received notification for the session (NOT their own tournament)
      const memberNotifs = await request
        .get('/api/notifications')
        .set('Authorization', `Bearer ${member.token}`);
      expect(memberNotifs.status).toBe(200);
      expect(memberNotifs.body.unreadCount).toBe(1);
      expect(memberNotifs.body.notifications[0]).toEqual(
        expect.objectContaining({
          type: 'GROUP_SESSION_CREATED',
          groupId,
          sessionId: sessionRes.body.session.id,
          venueProfileId: null,
        })
      );

      // Owner received notification for the tournament (NOT their own session)
      const ownerNotifs = await request
        .get('/api/notifications')
        .set('Authorization', `Bearer ${owner.token}`);
      expect(ownerNotifs.status).toBe(200);
      expect(ownerNotifs.body.unreadCount).toBe(1);
      expect(ownerNotifs.body.notifications[0]).toEqual(
        expect.objectContaining({
          type: 'GROUP_TOURNAMENT_CREATED',
          groupId,
          tournamentId: tourneyRes.body.tournament.id,
          venueProfileId: null,
        })
      );
    });
  });

  describe('Lifecycle & Profile Cross-Links', () => {
    it('flips linked events to non-public when group becomes private and preserves them on group delete', async () => {
      const owner = await createTestUser();
      const member = await createTestUser();
      const game = await createTestGame();

      const groupRes = await createGroup(owner.token, { name: 'Evolving Club', visibility: 'PUBLIC' });
      const groupId = groupRes.body.group.id as string;
      await joinGroup(member.token, groupId);

      const sessionRes = await request
        .post('/api/sessions')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: 'Club Table',
          gameId: game.id,
          startTime: new Date(Date.now() + 3600_000).toISOString(),
          groupId,
          isPublic: true,
        });
      const tourneyRes = await request
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: 'Club League',
          gameId: game.id,
          startTime: new Date(Date.now() + 86400_000).toISOString(),
          groupId,
          isPublic: true,
        });

      // Member joins session before leaving later
      await request
        .post(`/api/sessions/${sessionRes.body.session.id}/join`)
        .set('Authorization', `Bearer ${member.token}`);

      // Switch group to PRIVATE -> linked events become non-public
      const makePrivate = await request
        .patch(`/api/groups/${groupId}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ visibility: 'PRIVATE', passcode: 'newsecret' });
      expect(makePrivate.status).toBe(200);

      const sessionInDb = await prisma.gameSession.findUnique({
        where: { id: sessionRes.body.session.id },
      });
      const tourneyInDb = await prisma.tournament.findUnique({
        where: { id: tourneyRes.body.tournament.id },
      });
      expect(sessionInDb?.isPublic).toBe(false);
      expect(tourneyInDb?.isPublic).toBe(false);

      // Member leaves group -> keeps existing session seat
      await request
        .post(`/api/groups/${groupId}/leave`)
        .set('Authorization', `Bearer ${member.token}`);
      const stillSeated = await prisma.sessionParticipant.findUnique({
        where: {
          sessionId_userId: { sessionId: sessionRes.body.session.id, userId: member.id },
        },
      });
      expect(stillSeated).not.toBeNull();

      // Delete group -> sessions & tournaments survive with groupId = null and stay non-public
      const deleted = await request
        .delete(`/api/groups/${groupId}`)
        .set('Authorization', `Bearer ${owner.token}`);
      expect(deleted.status).toBe(200);

      const survivingSession = await prisma.gameSession.findUnique({
        where: { id: sessionRes.body.session.id },
      });
      const survivingTourney = await prisma.tournament.findUnique({
        where: { id: tourneyRes.body.tournament.id },
      });
      expect(survivingSession?.groupId).toBeNull();
      expect(survivingSession?.isPublic).toBe(false);
      expect(survivingTourney?.groupId).toBeNull();
      expect(survivingTourney?.isPublic).toBe(false);
    });

    it('includes the user groups in GET /api/users/me/profile', async () => {
      const user = await createTestUser();
      const groupRes = await createGroup(user.token, { name: 'Profile Club' });

      const profileRes = await request
        .get('/api/users/me/profile')
        .set('Authorization', `Bearer ${user.token}`);

      expect(profileRes.status).toBe(200);
      expect(profileRes.body.groups).toEqual([
        expect.objectContaining({
          role: 'OWNER',
          group: expect.objectContaining({
            id: groupRes.body.group.id,
            name: 'Profile Club',
          }),
        }),
      ]);
    });
  });
});
