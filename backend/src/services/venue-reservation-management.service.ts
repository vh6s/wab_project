import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import type { VenueReservationsListQuery } from '../schemas/venues.schema.js';
import { VenueProfileServiceError } from './venues.service.js';
import { getManageableVenueAccess } from './venue-access.service.js';
import { venueReservationSelect } from './venue-reservation.select.js';
import { createNotification } from './notifications.service.js';

export async function listMyVenueReservations(
  userId: string,
  pagination: VenueReservationsListQuery
) {
  const [reservations, total] = await Promise.all([
    prisma.venueReservation.findMany({
      where: { userId },
      select: venueReservationSelect,
      orderBy: { startAt: 'desc' },
      skip: pagination.offset,
      take: pagination.limit,
    }),
    prisma.venueReservation.count({ where: { userId } }),
  ]);
  return {
    reservations,
    pagination: { ...pagination, total },
  };
}

export async function listVenueReservations(
  actorId: string,
  venueProfileId: string,
  pagination: VenueReservationsListQuery
) {
  await getManageableVenueAccess(actorId, venueProfileId);
  const where: Prisma.VenueReservationWhereInput = {
    table: { venueProfileId },
    startAt: { gte: new Date() },
  };
  const [reservations, total] = await Promise.all([
    prisma.venueReservation.findMany({
      where,
      select: venueReservationSelect,
      orderBy: { startAt: 'asc' },
      skip: pagination.offset,
      take: pagination.limit,
    }),
    prisma.venueReservation.count({ where }),
  ]);
  return {
    reservations,
    pagination: { ...pagination, total },
  };
}

async function cancelReservation(
  reservationId: string,
  actorId: string,
  venueProfileId?: string
): Promise<void> {
  if (venueProfileId) {
    await getManageableVenueAccess(actorId, venueProfileId);
  }

  const reservation = await prisma.venueReservation.findUnique({
    where: { id: reservationId },
    select: {
      id: true,
      userId: true,
      startAt: true,
      status: true,
      table: {
        select: {
          id: true,
          name: true,
          venueProfileId: true,
          venueProfile: { select: { name: true, timeZone: true } },
        },
      },
    },
  });
  if (!reservation || (venueProfileId && reservation.table.venueProfileId !== venueProfileId)) {
    throw new VenueProfileServiceError('Rezervace nebyla nalezena.', 404);
  }
  if (!venueProfileId && reservation.userId !== actorId) {
    throw new VenueProfileServiceError('Můžete zrušit pouze své vlastní rezervace.', 403);
  }
  if (reservation.status !== 'CONFIRMED' || reservation.startAt <= new Date()) {
    throw new VenueProfileServiceError('Tuto rezervaci už nelze zrušit.', 409);
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "venue_tables" WHERE "id" = ${reservation.table.id} FOR UPDATE
    `;
    const result = await transaction.venueReservation.updateMany({
      where: { id: reservation.id, status: 'CONFIRMED', startAt: { gt: new Date() } },
      data: { status: 'CANCELLED' },
    });
    if (result.count !== 1) {
      throw new VenueProfileServiceError('Tuto rezervaci už nelze zrušit.', 409);
    }
  });

  if (venueProfileId && reservation.userId !== actorId) {
    const formattedDate = new Intl.DateTimeFormat('cs-CZ', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: reservation.table.venueProfile.timeZone,
    }).format(reservation.startAt);
    await createNotification({
      userId: reservation.userId,
      type: 'VENUE_RESERVATION_CANCELLED',
      title: 'Rezervace stolu byla zrušena',
      message: `Herna „${reservation.table.venueProfile.name}“ zrušila vaši rezervaci stolu ${reservation.table.name} (${formattedDate}).`,
      venueProfileId: reservation.table.venueProfileId,
    });
  }
}

export async function cancelMyVenueReservation(userId: string, reservationId: string) {
  await cancelReservation(reservationId, userId);
}

export async function cancelVenueReservation(
  ownerId: string,
  venueProfileId: string,
  reservationId: string
) {
  await cancelReservation(reservationId, ownerId, venueProfileId);
}
