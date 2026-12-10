import { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import type {
  CreateVenueTableInput,
  UpdateVenueBookingSettingsInput,
} from '../schemas/venues.schema.js';
import { VenueProfileServiceError, getOwnedVenueProfile } from './venues.service.js';

const bookingSettingsSelect = {
  id: true,
  timeZone: true,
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
    select: {
      id: true,
      name: true,
      capacity: true,
      isActive: true,
    },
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

export async function setVenueTableActive(
  ownerId: string,
  venueProfileId: string,
  tableId: string,
  isActive: boolean
) {
  await getOwnedVenueProfile(ownerId, venueProfileId);
  return prisma.$transaction(async (transaction) => {
    const lockedTables = await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "venue_tables" WHERE "id" = ${tableId} FOR UPDATE
    `;
    if (lockedTables.length === 0) {
      throw new VenueProfileServiceError('Stůl nebyl nalezen.', 404);
    }

    const table = await transaction.venueTable.findFirst({
      where: { id: tableId, venueProfileId },
      select: { id: true, isActive: true },
    });
    if (!table) {
      throw new VenueProfileServiceError('Stůl nebyl nalezen.', 404);
    }

    if (!isActive && table.isActive) {
      const futureReservations = await transaction.venueReservation.count({
        where: {
          venueTableId: tableId,
          status: 'CONFIRMED',
          startAt: { gt: new Date() },
        },
      });
      if (futureReservations > 0) {
        throw new VenueProfileServiceError(
          'Před znepřístupněním stolu nejprve zrušte jeho budoucí rezervace.',
          409
        );
      }
    }

    return transaction.venueTable.update({
      where: { id: tableId },
      data: { isActive },
      select: { id: true, name: true, capacity: true, isActive: true },
    });
  });
}
