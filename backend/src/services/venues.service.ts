import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import type {
  CreateVenueProfileInput,
  UpdateVenueProfileInput,
  VenueProfileListQuery,
} from '../schemas/venues.schema.js';

export class VenueProfileServiceError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 403 | 404 | 409
  ) {
    super(message);
    this.name = 'VenueProfileServiceError';
  }
}

export const venueProfileSelect = {
  id: true,
  name: true,
  description: true,
  address: true,
  city: true,
  contactEmail: true,
  phone: true,
  website: true,
  timeZone: true,
  status: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  games: {
    select: {
      id: true,
      gameId: true,
      availableToPlay: true,
      availableToRent: true,
      copyCount: true,
      game: {
        select: {
          id: true,
          title: true,
          imageUrl: true,
          category: true,
          minPlayers: true,
          maxPlayers: true,
          playTimeMinutes: true,
        },
      },
    },
    orderBy: { game: { title: 'asc' } },
  },
} satisfies Prisma.VenueProfileSelect;

const venueProfileOwnerSelect = {
  ...venueProfileSelect,
  ownerId: true,
} satisfies Prisma.VenueProfileSelect;

type PublishableVenue = {
  name: string;
  address: string | null;
  city: string | null;
  games: Array<{ availableToPlay: boolean; availableToRent: boolean }>;
};

function isCompleteVenueProfile(profile: PublishableVenue): boolean {
  return Boolean(
    profile.name.trim() &&
      profile.address?.trim() &&
      profile.city?.trim() &&
      profile.games.length > 0 &&
      profile.games.some((game) => game.availableToPlay || game.availableToRent)
  );
}

export async function createVenueProfile(input: CreateVenueProfileInput) {
  const owner = await prisma.user.findUnique({
    where: { id: input.ownerId },
    select: { id: true, isBanned: true },
  });

  if (!owner) {
    throw new VenueProfileServiceError('The selected owner was not found.', 404);
  }

  if (owner.isBanned) {
    throw new VenueProfileServiceError('A suspended user cannot own a venue profile.', 409);
  }

  return prisma.venueProfile.create({
    data: {
      name: input.name,
      ownerId: input.ownerId,
    },
    select: venueProfileOwnerSelect,
  });
}

export async function listPublishedVenueProfiles(input: VenueProfileListQuery) {
  const where: Prisma.VenueProfileWhereInput = {
    status: 'PUBLISHED',
    ...(input.city ? { city: { contains: input.city, mode: 'insensitive' } } : {}),
    ...(input.search
      ? {
          OR: [
            { name: { contains: input.search, mode: 'insensitive' } },
            { description: { contains: input.search, mode: 'insensitive' } },
            { city: { contains: input.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [venueProfiles, total] = await Promise.all([
    prisma.venueProfile.findMany({
      where,
      select: venueProfileSelect,
      orderBy: [{ publishedAt: 'desc' }, { name: 'asc' }],
      skip: input.offset,
      take: input.limit,
    }),
    prisma.venueProfile.count({ where }),
  ]);

  return {
    venueProfiles,
    pagination: { total, limit: input.limit, offset: input.offset },
  };
}

export async function listOwnedVenueProfiles(ownerId: string) {
  return prisma.venueProfile.findMany({
    where: { ownerId },
    select: venueProfileOwnerSelect,
    orderBy: { updatedAt: 'desc' },
  });
}

export async function getPublishedVenueProfile(id: string) {
  const venueProfile = await prisma.venueProfile.findFirst({
    where: { id, status: 'PUBLISHED' },
    select: venueProfileSelect,
  });
  if (!venueProfile) return null;

  const activeLoans = await prisma.venueGameLoan.groupBy({
    by: ['gameId'],
    where: { venueProfileId: id, status: 'BORROWED' },
    _count: { _all: true },
  });
  const borrowedCountByGameId = new Map(
    activeLoans.map(({ gameId, _count }) => [gameId, _count._all])
  );

  return {
    ...venueProfile,
    games: venueProfile.games.map((venueGame) => ({
      ...venueGame,
      availableCopies: venueGame.availableToRent
        ? Math.max(0, venueGame.copyCount - (borrowedCountByGameId.get(venueGame.gameId) ?? 0))
        : 0,
    })),
  };
}

export async function getOwnedVenueProfile(ownerId: string, id: string) {
  const venueProfile = await prisma.venueProfile.findUnique({
    where: { id },
    select: venueProfileOwnerSelect,
  });

  if (!venueProfile) {
    throw new VenueProfileServiceError('Venue profile not found.', 404);
  }

  if (venueProfile.ownerId !== ownerId) {
    throw new VenueProfileServiceError('Only the assigned owner can manage this venue profile.', 403);
  }

  return venueProfile;
}

export async function updateOwnedVenueProfile(
  ownerId: string,
  id: string,
  input: UpdateVenueProfileInput
) {
  const currentProfile = await getOwnedVenueProfile(ownerId, id);
  const games = input.games;

  if (games) {
    const existingGames = await prisma.game.findMany({
      where: { id: { in: games.map((game) => game.gameId) } },
      select: { id: true },
    });

    if (existingGames.length !== games.length) {
      throw new VenueProfileServiceError('One or more selected games were not found.', 400);
    }
  }

  const nextProfile: PublishableVenue = {
    name: input.name ?? currentProfile.name,
    address: input.address === undefined ? currentProfile.address : input.address,
    city: input.city === undefined ? currentProfile.city : input.city,
    games:
      games ??
      currentProfile.games.map((game) => ({
        availableToPlay: game.availableToPlay,
        availableToRent: game.availableToRent,
      })),
  };

  if (currentProfile.status === 'PUBLISHED' && !isCompleteVenueProfile(nextProfile)) {
    throw new VenueProfileServiceError(
      'A published venue must keep its address, city, and at least one available game.',
      409
    );
  }

  const data: Prisma.VenueProfileUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.description !== undefined) data.description = input.description;
  if (input.address !== undefined) data.address = input.address;
  if (input.city !== undefined) data.city = input.city;
  if (input.contactEmail !== undefined) data.contactEmail = input.contactEmail;
  if (input.phone !== undefined) data.phone = input.phone;
  if (input.website !== undefined) data.website = input.website;
  if (games !== undefined) {
    data.games = {
      deleteMany: {},
      create: games.map((game) => ({
        game: { connect: { id: game.gameId } },
        availableToPlay: game.availableToPlay,
        availableToRent: game.availableToRent,
        copyCount: game.copyCount,
      })),
    };
  }

  return prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "venue_profiles" WHERE "id" = ${id} FOR UPDATE
    `;

    if (games !== undefined) {
      const activeLoans = await transaction.venueGameLoan.groupBy({
        by: ['gameId'],
        where: { venueProfileId: id, status: 'BORROWED' },
        _count: { _all: true },
      });
      const activeLoanCountByGameId = new Map(
        activeLoans.map(({ gameId, _count }) => [gameId, _count._all])
      );
      const nextGameIds = new Set(games.map(({ gameId }) => gameId));

      for (const [gameId, activeLoanCount] of activeLoanCountByGameId) {
        if (!nextGameIds.has(gameId)) {
          throw new VenueProfileServiceError(
            'A game with active loans cannot be removed from the venue.',
            409
          );
        }
        const nextGame = games.find((game) => game.gameId === gameId);
        if (nextGame && nextGame.copyCount < activeLoanCount) {
          throw new VenueProfileServiceError(
            'The number of copies cannot be lower than the number currently borrowed.',
            409
          );
        }
      }
    }

    return transaction.venueProfile.update({
      where: { id },
      data,
      select: venueProfileOwnerSelect,
    });
  });
}

export async function publishOwnedVenueProfile(ownerId: string, id: string) {
  const venueProfile = await getOwnedVenueProfile(ownerId, id);

  if (!isCompleteVenueProfile(venueProfile)) {
    throw new VenueProfileServiceError(
      'Add an address, city, and at least one available game before publishing.',
      409
    );
  }

  return prisma.venueProfile.update({
    where: { id },
    data: {
      status: 'PUBLISHED',
      publishedAt: venueProfile.publishedAt ?? new Date(),
    },
    select: venueProfileOwnerSelect,
  });
}
