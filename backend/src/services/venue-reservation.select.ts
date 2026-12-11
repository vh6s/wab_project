import type { Prisma } from '@prisma/client';

export const venueReservationSelect = {
  id: true,
  startAt: true,
  endAt: true,
  partySize: true,
  note: true,
  status: true,
  table: {
    select: {
      id: true,
      name: true,
      capacity: true,
      venueProfile: {
        select: {
          id: true,
          name: true,
          city: true,
          timeZone: true,
        },
      },
    },
  },
  user: { select: { id: true, username: true } },
} satisfies Prisma.VenueReservationSelect;
