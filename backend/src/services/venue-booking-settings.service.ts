import { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import type {
  CreateVenueTableInput,
  UpdateVenueBookingSettingsInput,
  UpdateVenueTableInput,
} from '../schemas/venues.schema.js';
import { VenueProfileServiceError, getOwnedVenueProfile } from './venues.service.js';

const bookingSettingsSelect = {
  id: true,
  timeZone: true,
  openingHours: {
    select: { weekday: true, isClosed: true, openTime: true, closeTime: true },
    orderBy: { weekday: 'asc' },
  },
  tables: {
    select: { id: true, name: true, capacity: true, isActive: true },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.VenueProfileSelect;

function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

export async function getVenueBookingSettings(ownerId: string, venueProfileId: string) {
  await getOwnedVenueProfile(ownerId, venueProfileId);
  return prisma.venueProfile.findUniqueOrThrow({
    where: { id: venueProfileId },
    select: bookingSettingsSelect,
  });
}

export async function updateVenueBookingSettings(
  ownerId: string,
  venueProfileId: string,
  input: UpdateVenueBookingSettingsInput
) {
  await getOwnedVenueProfile(ownerId, venueProfileId);
  if (!isValidTimeZone(input.timeZone)) {
    throw new VenueProfileServiceError('Zadejte platné časové pásmo herny.', 400);
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "venue_profiles" WHERE "id" = ${venueProfileId} FOR UPDATE
    `;
    await transaction.venueProfile.update({
      where: { id: venueProfileId },
      data: { timeZone: input.timeZone },
    });
    await transaction.venueOpeningHours.deleteMany({ where: { venueProfileId } });
    await transaction.venueOpeningHours.createMany({
      data: input.openingHours.map((hours) => ({
        venueProfileId,
        weekday: hours.weekday,
        isClosed: hours.isClosed,
        openTime: hours.isClosed ? null : hours.openTime,
        closeTime: hours.isClosed ? null : hours.closeTime,
      })),
    });
  });

  return getVenueBookingSettings(ownerId, venueProfileId);
}

export async function createVenueTable(
  ownerId: string,
  venueProfileId: string,
  input: CreateVenueTableInput
) {
  await getOwnedVenueProfile(ownerId, venueProfileId);
  try {
    return await prisma.venueTable.create({
      data: { venueProfileId, name: input.name, capacity: input.capacity },
      select: { id: true, name: true, capacity: true, isActive: true },
    });
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new VenueProfileServiceError('Stůl s tímto názvem už existuje.', 409);
    }
    throw error;
  }
}

export async function updateVenueTable(
  ownerId: string,
  venueProfileId: string,
  tableId: string,
  input: UpdateVenueTableInput
) {
  await getOwnedVenueProfile(ownerId, venueProfileId);
  try {
    return await prisma.$transaction(async (transaction) => {
      const lockedTables = await transaction.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "venue_tables" WHERE "id" = ${tableId} FOR UPDATE
      `;
      if (lockedTables.length === 0) {
        throw new VenueProfileServiceError('Stůl nebyl nalezen.', 404);
      }

      const table = await transaction.venueTable.findFirst({
        where: { id: tableId, venueProfileId },
        select: { id: true, capacity: true, isActive: true },
      });
      if (!table) {
        throw new VenueProfileServiceError('Stůl nebyl nalezen.', 404);
      }

      if (input.isActive === false && table.isActive) {
        const futureReservations = await transaction.venueReservation.count({
          where: { venueTableId: tableId, status: 'CONFIRMED', startAt: { gt: new Date() } },
        });
        if (futureReservations > 0) {
          throw new VenueProfileServiceError(
            'Před znepřístupněním stolu nejprve zrušte jeho budoucí rezervace.',
            409
          );
        }
      }

      if (input.capacity !== undefined && input.capacity < table.capacity) {
        const conflictingBooking = await transaction.venueReservation.findFirst({
          where: {
            venueTableId: tableId,
            status: 'CONFIRMED',
            startAt: { gt: new Date() },
            partySize: { gt: input.capacity },
          },
          select: { id: true, partySize: true },
        });
        if (conflictingBooking) {
          throw new VenueProfileServiceError(
            `Kapacitu nelze snížit na ${input.capacity} míst – na stole je budoucí rezervace pro ${conflictingBooking.partySize} hráčů.`,
            409
          );
        }
      }

      return transaction.venueTable.update({
        where: { id: tableId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        select: { id: true, name: true, capacity: true, isActive: true },
      });
    });
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new VenueProfileServiceError('Stůl s tímto názvem už existuje.', 409);
    }
    throw error;
  }
}

export async function deleteVenueTable(
  ownerId: string,
  venueProfileId: string,
  tableId: string
): Promise<void> {
  await getOwnedVenueProfile(ownerId, venueProfileId);
  await prisma.$transaction(async (transaction) => {
    const lockedTables = await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "venue_tables" WHERE "id" = ${tableId} FOR UPDATE
    `;
    if (lockedTables.length === 0) {
      throw new VenueProfileServiceError('Stůl nebyl nalezen.', 404);
    }

    const table = await transaction.venueTable.findFirst({
      where: { id: tableId, venueProfileId },
      select: { id: true },
    });
    if (!table) {
      throw new VenueProfileServiceError('Stůl nebyl nalezen.', 404);
    }

    const [futureCount, totalCount] = await Promise.all([
      transaction.venueReservation.count({
        where: { venueTableId: tableId, status: 'CONFIRMED', startAt: { gt: new Date() } },
      }),
      transaction.venueReservation.count({
        where: { venueTableId: tableId },
      }),
    ]);

    if (futureCount > 0) {
      throw new VenueProfileServiceError(
        'Stůl nelze smazat, protože má potvrzené budoucí rezervace. Nejprve je zrušte.',
        409
      );
    }
    if (totalCount > 0) {
      throw new VenueProfileServiceError(
        'Stůl má historii rezervací, takže ho nelze úplně smazat. Můžete ho ale znepřístupnit.',
        409
      );
    }

    await transaction.venueTable.delete({ where: { id: tableId } });
  });
}
