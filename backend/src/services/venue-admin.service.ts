import { prisma } from '../db.js';
import type { AdminUpdateVenueProfileInput } from '../schemas/venues.schema.js';
import { VenueProfileServiceError } from './venues.service.js';

const adminVenueSelect = {
  id: true,
  name: true,
  ownerId: true,
  city: true,
  address: true,
  latitude: true,
  longitude: true,
  status: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  owner: {
    select: {
      id: true,
      username: true,
      email: true,
    },
  },
  _count: {
    select: {
      games: true,
      tables: true,
      employees: true,
    },
  },
} as const;

export async function adminListVenueProfiles() {
  const venueProfiles = await prisma.venueProfile.findMany({
    select: adminVenueSelect,
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
  });
  return { venueProfiles };
}

export async function adminUpdateVenueProfile(id: string, input: AdminUpdateVenueProfileInput) {
  const existing = await prisma.venueProfile.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    throw new VenueProfileServiceError('Venue profile not found.', 404);
  }

  if (input.ownerId) {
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
  }

  return prisma.venueProfile.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.ownerId !== undefined ? { ownerId: input.ownerId } : {}),
    },
    select: adminVenueSelect,
  });
}
