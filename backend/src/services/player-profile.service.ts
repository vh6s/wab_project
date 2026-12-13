import { prisma } from '../db.js';
import type { UpdateMyProfileInput } from '../schemas/profile.schema.js';
import {
  profileSessionParticipationInclude,
  profileTournamentMatchInclude,
  profileTournamentParticipationInclude,
} from './player-profile.mappers.js';
import { buildPlayerProfileAnalytics } from './player-profile.stats.js';
import { venueGameLoanSelect } from './venue-game-loan.select.js';
import { venueReservationSelect } from './venue-reservation.select.js';

const publicSelfUserSelect = {
  id: true,
  email: true,
  username: true,
  avatarUrl: true,
  bio: true,
  createdAt: true,
  updatedAt: true,
  role: {
    select: {
      name: true,
    },
  },
} as const;

export type ProfileUpdateResult =
  | {
      ok: true;
      user: {
        id: string;
        email: string;
        username: string;
        role: string;
        avatarUrl: string | null;
        bio: string | null;
        createdAt: Date;
        updatedAt: Date;
      };
    }
  | { ok: false; status: 404 | 409; error: string };

/**
 * Loads the authenticated player's full profile, aggregated stats, tournament record,
 * recent matches, frequent fellow players, and collection overview.
 */
export async function getMyPlayerProfile(userId: string) {
  const [
    user,
    sessionParticipations,
    tournamentParticipations,
    completedTournamentMatches,
    collectionItems,
    totalOwned,
    totalFavorites,
    totalWishlist,
    groupMemberships,
    upcomingReservations,
    activeLoans,
    activeListings,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: publicSelfUserSelect,
    }),
    prisma.sessionParticipant.findMany({
      where: {
        userId,
        status: 'JOINED',
        session: { status: 'COMPLETED' },
      },
      include: profileSessionParticipationInclude,
    }),
    prisma.tournamentParticipant.findMany({
      where: { userId },
      include: profileTournamentParticipationInclude,
      orderBy: { tournament: { startTime: 'desc' } },
    }),
    prisma.tournamentMatch.findMany({
      where: {
        status: 'COMPLETED',
        OR: [{ player1: { userId } }, { player2: { userId } }],
      },
      include: profileTournamentMatchInclude,
    }),
    prisma.userGameCollection.findMany({
      where: { userId },
      include: {
        game: {
          select: {
            id: true,
            title: true,
            category: true,
            imageUrl: true,
            minPlayers: true,
            maxPlayers: true,
            playTimeMinutes: true,
            averageRating: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 24,
    }),
    prisma.userGameCollection.count({ where: { userId, isOwned: true } }),
    prisma.userGameCollection.count({ where: { userId, isFavorite: true } }),
    prisma.userGameCollection.count({ where: { userId, inWishlist: true } }),
    prisma.groupMember.findMany({
      where: { userId, status: 'JOINED' },
      select: {
        role: true,
        joinedAt: true,
        group: {
          select: {
            id: true,
            name: true,
            description: true,
            visibility: true,
            ownerId: true,
            createdAt: true,
            updatedAt: true,
            owner: {
              select: {
                id: true,
                username: true,
                avatarUrl: true,
              },
            },
            _count: {
              select: {
                members: { where: { status: 'JOINED' } },
              },
            },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    }),
    prisma.venueReservation.findMany({
      where: {
        userId,
        status: 'CONFIRMED',
        startAt: { gte: new Date() },
      },
      select: venueReservationSelect,
      orderBy: { startAt: 'asc' },
      take: 6,
    }),
    prisma.venueGameLoan.findMany({
      where: {
        userId,
        status: 'BORROWED',
      },
      select: venueGameLoanSelect,
      orderBy: { dueAt: 'asc' },
    }),
    prisma.bazaarListing.findMany({
      where: {
        sellerId: userId,
        status: 'ACTIVE',
      },
      select: {
        id: true,
        title: true,
        price: true,
        city: true,
        condition: true,
        createdAt: true,
        game: {
          select: {
            id: true,
            title: true,
            imageUrl: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 6,
    }),
  ]);

  if (!user) {
    return null;
  }

  const analytics = buildPlayerProfileAnalytics(
    userId,
    sessionParticipations,
    tournamentParticipations,
    completedTournamentMatches
  );

  return {
    player: {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role.name,
      avatarUrl: user.avatarUrl,
      bio: user.bio,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    ...analytics,
    collection: {
      summary: {
        totalOwned,
        totalFavorites,
        totalWishlist,
      },
      items: collectionItems,
    },
    groups: groupMemberships,
    upcomingReservations,
    activeLoans,
    activeListings,
  };
}

/**
 * Updates the authenticated player's editable profile fields (`username`, `bio`, `avatarUrl`),
 * enforcing username uniqueness.
 */
export async function updateMyPlayerProfile(
  userId: string,
  input: UpdateMyProfileInput
): Promise<ProfileUpdateResult> {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  if (!existing) {
    return { ok: false, status: 404, error: 'Hráčský profil nebyl nalezen.' };
  }

  if (input.username !== undefined) {
    const conflict = await prisma.user.findFirst({
      where: {
        username: input.username,
        id: { not: userId },
      },
      select: { id: true },
    });

    if (conflict) {
      return { ok: false, status: 409, error: 'Tato přezdívka je již obsazená.' };
    }
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.username !== undefined ? { username: input.username } : {}),
      ...(input.bio !== undefined ? { bio: input.bio } : {}),
      ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
    },
    select: publicSelfUserSelect,
  });

  return {
    ok: true,
    user: {
      id: updated.id,
      email: updated.email,
      username: updated.username,
      role: updated.role.name,
      avatarUrl: updated.avatarUrl,
      bio: updated.bio,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    },
  };
}
