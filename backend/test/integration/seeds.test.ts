import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { prisma } from '../../src/db.js';
import request from '../request.js';
import { seedRoles } from '../../prisma/seeds/roles.seed.js';
import { seedGames } from '../../prisma/seeds/games.seed.js';
import { seedDevUsers } from '../../prisma/seeds/dev-users.seed.js';
import { seedPlugins } from '../../prisma/seeds/plugins.seed.js';
import { seedVenueDemoData } from '../../prisma/seeds/venue-stats.seed.js';
import { seedOtherVenues } from '../../prisma/seeds/venues.seed.js';
import { seedGroups } from '../../prisma/seeds/groups.seed.js';
import { seedSessions } from '../../prisma/seeds/sessions.seed.js';
import { seedTournaments } from '../../prisma/seeds/tournaments.seed.js';
import { seedBazaar } from '../../prisma/seeds/bazaar.seed.js';
import { seedShowcaseProfile } from '../../prisma/seeds/showcase-profile.seed.js';

const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-me';

async function runFullShowcaseSeedPipeline(): Promise<void> {
  const prevLimit = process.env.SEED_GAMES_LIMIT;
  process.env.SEED_GAMES_LIMIT = '700';
  try {
    await seedRoles();
    await seedGames();
    await seedDevUsers();
    await seedPlugins();
    await seedVenueDemoData();
    await seedOtherVenues();
    await seedGroups();
    await seedSessions();
    await seedTournaments();
    await seedBazaar();
    await seedShowcaseProfile();
  } finally {
    if (prevLimit === undefined) {
      delete process.env.SEED_GAMES_LIMIT;
    } else {
      process.env.SEED_GAMES_LIMIT = prevLimit;
    }
  }
}

async function signHonzaToken() {
  const honza = await prisma.user.findUniqueOrThrow({
    where: { email: 'honza@kostky.cz' },
    include: { role: { select: { name: true } } },
  });
  const token = jwt.sign(
    { id: honza.id, email: honza.email, role: honza.role.name },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
  return { honza, token };
}

async function snapshotCounts() {
  const [
    venues,
    venueEmployees,
    groups,
    groupMembers,
    groupMessages,
    sessions,
    sessionParticipants,
    sessionMessages,
    tournaments,
    tournamentParticipants,
    tournamentMatches,
    bazaarListings,
    bazaarMessages,
    collections,
    notifications,
  ] = await Promise.all([
    prisma.venueProfile.count(),
    prisma.venueProfileEmployee.count(),
    prisma.gameGroup.count(),
    prisma.groupMember.count(),
    prisma.groupMessage.count(),
    prisma.gameSession.count(),
    prisma.sessionParticipant.count(),
    prisma.sessionMessage.count(),
    prisma.tournament.count(),
    prisma.tournamentParticipant.count(),
    prisma.tournamentMatch.count(),
    prisma.bazaarListing.count(),
    prisma.bazaarMessage.count(),
    prisma.userGameCollection.count(),
    prisma.notification.count(),
  ]);

  return {
    venues,
    venueEmployees,
    groups,
    groupMembers,
    groupMessages,
    sessions,
    sessionParticipants,
    sessionMessages,
    tournaments,
    tournamentParticipants,
    tournamentMatches,
    bazaarListings,
    bazaarMessages,
    collections,
    notifications,
  };
}

describe('Showcase Database Seeds Integration (honza@kostky.cz)', () => {
  it(
    'populates rich showcase content, statistics across all modules, and stays idempotent on re-run',
    async () => {
      await runFullShowcaseSeedPipeline();
      const { honza, token } = await signHonzaToken();

      // 1. Player Profile & Personal Statistics
      const profileRes = await request
        .get('/api/users/me/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(profileRes.body.player.email).toBe('honza@kostky.cz');
      expect(profileRes.body.overallStats.totalMatches).toBeGreaterThanOrEqual(15);
      expect(profileRes.body.overallStats.wins).toBeGreaterThan(0);
      expect(profileRes.body.overallStats.draws).toBeGreaterThan(0);
      expect(profileRes.body.overallStats.losses).toBeGreaterThan(0);
      expect(profileRes.body.overallStats.totalPlaytimeMinutes).toBeGreaterThan(300);
      expect(profileRes.body.overallStats.uniqueGamesPlayed).toBeGreaterThanOrEqual(6);
      expect(profileRes.body.mostPlayedGames.length).toBeGreaterThanOrEqual(5);
      expect(profileRes.body.frequentPlayers.length).toBeGreaterThanOrEqual(4);
      expect(profileRes.body.recentMatches.length).toBeGreaterThanOrEqual(10);
      expect(profileRes.body.tournamentStats.tournamentsEntered).toBeGreaterThanOrEqual(6);
      expect(profileRes.body.tournamentStats.championships).toBeGreaterThanOrEqual(1);
      expect(profileRes.body.tournamentStats.podiumFinishes).toBeGreaterThanOrEqual(3);
      expect(profileRes.body.collection.summary.totalOwned).toBeGreaterThanOrEqual(10);
      expect(profileRes.body.collection.summary.totalFavorites).toBeGreaterThanOrEqual(5);
      expect(profileRes.body.collection.summary.totalWishlist).toBeGreaterThanOrEqual(4);
      expect(profileRes.body.groups.length).toBeGreaterThanOrEqual(5);
      expect(profileRes.body.upcomingReservations.length).toBeGreaterThanOrEqual(2);
      expect(profileRes.body.activeLoans.length).toBeGreaterThanOrEqual(2);
      expect(profileRes.body.activeListings.length).toBeGreaterThanOrEqual(4);

      // 2. Global & Per-Game Statistics
      const globalAnalyticsRes = await request.get('/api/games/analytics/overview').expect(200);
      expect(globalAnalyticsRes.body.summary.completedMatchesCount).toBeGreaterThanOrEqual(20);
      expect(globalAnalyticsRes.body.summary.activeSessionsCount).toBeGreaterThanOrEqual(10);
      expect(globalAnalyticsRes.body.mostPlayedGames.length).toBeGreaterThanOrEqual(5);
      expect(globalAnalyticsRes.body.trendingGames.length).toBeGreaterThanOrEqual(5);

      const brassGame = await prisma.game.findUniqueOrThrow({ where: { bggId: 224517 } });
      const gameStatsRes = await request.get(`/api/games/${brassGame.id}/statistics`).expect(200);
      expect(gameStatsRes.body.sessionMetrics.completedMatches).toBeGreaterThanOrEqual(2);
      expect(gameStatsRes.body.playtimeMetrics.averageActualDurationMinutes).toBeGreaterThan(0);
      expect(gameStatsRes.body.hallOfFame.length).toBeGreaterThan(0);

      // 3. Venues Directory, Honza's Flagship Venue Stats, Staff Team & Cross-Venue Roles
      const venuesRes = await request.get('/api/venues?limit=20').expect(200);
      expect(venuesRes.body.venueProfiles.length).toBeGreaterThanOrEqual(8);
      expect(venuesRes.body.cities.length).toBeGreaterThanOrEqual(6);

      const ownedVenuesRes = await request
        .get('/api/venues/mine')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(ownedVenuesRes.body.venueProfiles.length).toBeGreaterThanOrEqual(1);
      const flagshipVenue = ownedVenuesRes.body.venueProfiles[0];

      const venueStatsRes = await request
        .get(`/api/venues/${flagshipVenue.id}/statistics?days=90`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(venueStatsRes.body.reservations.total).toBeGreaterThan(20);
      expect(venueStatsRes.body.loans.total).toBeGreaterThan(10);
      expect(venueStatsRes.body.loans.overdue).toBeGreaterThanOrEqual(1);

      const venueTeamRes = await request
        .get(`/api/venues/${flagshipVenue.id}/employees`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      const teamEmployees = venueTeamRes.body.employees as Array<{ status: string }>;
      expect(teamEmployees.filter((e) => e.status === 'ACTIVE').length).toBeGreaterThanOrEqual(2);
      expect(teamEmployees.filter((e) => e.status === 'INVITED').length).toBeGreaterThanOrEqual(1);

      const membershipsRes = await request
        .get('/api/venues/employees/mine')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(membershipsRes.body.memberships.length).toBeGreaterThanOrEqual(1);

      const invitationsRes = await request
        .get('/api/venues/invitations/mine')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(invitationsRes.body.invitations.length).toBeGreaterThanOrEqual(1);

      // 4. Community Groups (Owner public/private, Member public/private, Non-member public/private)
      const groupsRes = await request.get('/api/groups?limit=20').expect(200);
      expect(groupsRes.body.groups.length).toBeGreaterThanOrEqual(7);
      const honzaOwnedGroups = groupsRes.body.groups.filter(
        (g: { ownerId: string }) => g.ownerId === honza.id
      );
      expect(honzaOwnedGroups.some((g: { visibility: string }) => g.visibility === 'PUBLIC')).toBe(true);
      expect(honzaOwnedGroups.some((g: { visibility: string }) => g.visibility === 'PRIVATE')).toBe(true);

      // 5. Game Tables (General Public, Public Group Open & Members-Only, Private Group)
      const publicSessionsRes = await request.get('/api/sessions').expect(200);
      const publicSessions = publicSessionsRes.body.sessions as Array<{
        groupId: string | null;
        isPublic: boolean;
        group: { visibility: string } | null;
      }>;
      expect(publicSessions.some((s) => s.groupId === null && s.isPublic)).toBe(true);
      expect(
        publicSessions.some((s) => s.groupId !== null && s.group?.visibility === 'PUBLIC' && s.isPublic)
      ).toBe(true);
      expect(publicSessions.every((s) => s.isPublic && s.group?.visibility !== 'PRIVATE')).toBe(true);

      const myGroupSessionsRes = await request
        .get('/api/sessions?scope=my-groups')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      const myGroupSessions = myGroupSessionsRes.body.sessions as Array<{
        title: string;
        isPublic: boolean;
        group: { name: string; visibility: string } | null;
      }>;
      expect(
        myGroupSessions.some((s) => s.group?.visibility === 'PUBLIC' && s.isPublic)
      ).toBe(true);
      expect(
        myGroupSessions.some((s) => s.group?.visibility === 'PUBLIC' && !s.isPublic)
      ).toBe(true);
      expect(
        myGroupSessions.some((s) => s.group?.visibility === 'PRIVATE' && !s.isPublic)
      ).toBe(true);
      // Unjoined private group table must NOT leak into Honza's group feed
      expect(
        myGroupSessions.some((s) => s.group?.name === 'Ostravská strategická pevnost')
      ).toBe(false);

      // 6. Tournaments (Public & Group, All Formats & Statuses, Valid Brackets/Standings)
      const publicTournamentsRes = await request.get('/api/tournaments?limit=20').expect(200);
      const publicTournaments = publicTournamentsRes.body.items as Array<{
        id: string;
        groupId: string | null;
        format: string;
        status: string;
      }>;
      expect(publicTournaments.some((t) => t.groupId === null)).toBe(true);
      expect(publicTournaments.some((t) => t.groupId !== null)).toBe(true);

      const myGroupTournamentsRes = await request
        .get('/api/tournaments?scope=my-groups&limit=20')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      const myGroupTournaments = myGroupTournamentsRes.body.items as Array<{
        id: string;
        isPublic: boolean;
        group: { visibility: string } | null;
      }>;
      expect(myGroupTournaments.some((t) => t.group?.visibility === 'PUBLIC')).toBe(true);
      expect(myGroupTournaments.some((t) => t.group?.visibility === 'PRIVATE')).toBe(true);
      expect(myGroupTournaments.some((t) => t.group?.visibility === 'PUBLIC' && !t.isPublic)).toBe(true);

      for (const tournament of publicTournaments.slice(0, 5)) {
        const detailRes = await request
          .get(`/api/tournaments/${tournament.id}`)
          .set('Authorization', `Bearer ${token}`)
          .expect(200);
        expect(detailRes.body.tournament.id).toBe(tournament.id);
      }

      // 7. Bazaar Listings (All Preferring Games with Pictures) + Wishlist Alerts + Conversations
      const bazaarRes = await request.get('/api/bazaar?limit=50').expect(200);
      const activeListings = bazaarRes.body.items as Array<{
        id: string;
        sellerId: string;
        game: { imageUrl: string | null } | null;
      }>;
      expect(activeListings.length).toBeGreaterThanOrEqual(15);
      expect(activeListings.every((l) => Boolean(l.game?.imageUrl))).toBe(true);

      const alertsRes = await request
        .get('/api/bazaar/alerts')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(alertsRes.body.items.length).toBeGreaterThanOrEqual(4);

      const honzaActiveListing = activeListings.find((l) => l.sellerId === honza.id);
      expect(honzaActiveListing).toBeDefined();

      const honzaConversations = await prisma.bazaarMessage.findMany({
        where: { listing: { sellerId: honza.id } },
      });
      expect(honzaConversations.length).toBeGreaterThanOrEqual(4);

      // Verify conversations API works on Honza's listing with messages
      const scytheListing = await prisma.bazaarListing.findFirstOrThrow({
        where: { sellerId: honza.id, title: { contains: 'Scythe' } },
      });
      const convRes = await request
        .get(`/api/bazaar/${scytheListing.id}/conversations`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(convRes.body.items.length).toBeGreaterThanOrEqual(1);

      // 8. Curated Notifications for Honza
      const notifRes = await request
        .get('/api/notifications')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(notifRes.body.notifications.length).toBeGreaterThanOrEqual(6);
      expect(notifRes.body.unreadCount).toBeGreaterThanOrEqual(3);

      // 9. Idempotency Check: Second Full Seed Run Must Produce Zero Duplicates
      const firstSnapshot = await snapshotCounts();
      await runFullShowcaseSeedPipeline();
      const secondSnapshot = await snapshotCounts();
      expect(secondSnapshot).toEqual(firstSnapshot);
    },
    30_000
  );
});
