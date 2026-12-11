import type { Prisma } from '@prisma/client';

export const venueProfileSelect = {
  id: true,
  name: true,
  description: true,
  address: true,
  city: true,
  latitude: true,
  longitude: true,
  contactEmail: true,
  phone: true,
  website: true,
  timeZone: true,
  status: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  openingHours: {
    select: {
      weekday: true,
      isClosed: true,
      openTime: true,
      closeTime: true,
    },
    orderBy: { weekday: 'asc' },
  },
  tables: {
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      capacity: true,
      isActive: true,
    },
    orderBy: { createdAt: 'asc' },
  },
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

export const venueProfileOwnerSelect = {
  ...venueProfileSelect,
  ownerId: true,
} satisfies Prisma.VenueProfileSelect;

export type PublishableVenue = {
  name: string;
  address: string | null;
  city: string | null;
  games: Array<{ availableToPlay: boolean; availableToRent: boolean }>;
};

export function isCompleteVenueProfile(profile: PublishableVenue): boolean {
  return Boolean(
    profile.name.trim() &&
      profile.address?.trim() &&
      profile.city?.trim() &&
      profile.games.length > 0 &&
      profile.games.some((game) => game.availableToPlay || game.availableToRent)
  );
}
