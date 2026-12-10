import type { Prisma } from '@prisma/client';

export const venueGameLoanSelect = {
  id: true,
  status: true,
  borrowedAt: true,
  dueAt: true,
  returnedAt: true,
  game: {
    select: {
      id: true,
      title: true,
      imageUrl: true,
    },
  },
  venueProfile: {
    select: {
      id: true,
      name: true,
      city: true,
      timeZone: true,
    },
  },
  user: {
    select: {
      id: true,
      username: true,
    },
  },
} satisfies Prisma.VenueGameLoanSelect;
