import { prisma } from '../db.js';
import { venueProfileOwnerSelect } from './venue-profile.select.js';
import { VenueProfileServiceError } from './venues.service.js';

export type VenueManageAccessRole = 'OWNER' | 'EMPLOYEE';

export async function getManageableVenueAccess(userId: string, venueProfileId: string) {
  const venueProfile = await prisma.venueProfile.findUnique({
    where: { id: venueProfileId },
    select: venueProfileOwnerSelect,
  });

  if (!venueProfile) {
    throw new VenueProfileServiceError('Venue profile not found.', 404);
  }

  if (venueProfile.ownerId === userId) {
    return { venueProfile, accessRole: 'OWNER' as VenueManageAccessRole };
  }

  const membership = await prisma.venueProfileEmployee.findUnique({
    where: { venueProfileId_userId: { venueProfileId, userId } },
    select: { status: true },
  });

  if (membership?.status === 'ACTIVE') {
    return { venueProfile, accessRole: 'EMPLOYEE' as VenueManageAccessRole };
  }

  throw new VenueProfileServiceError('Nemáte oprávnění spravovat tuto hernu.', 403);
}

export async function getViewerVenueAccess(
  userId: string | undefined,
  venueProfileId: string
): Promise<{ canManage: boolean; role: VenueManageAccessRole | null }> {
  if (!userId) {
    return { canManage: false, role: null };
  }
  try {
    const { accessRole } = await getManageableVenueAccess(userId, venueProfileId);
    return { canManage: true, role: accessRole };
  } catch {
    return { canManage: false, role: null };
  }
}

export async function getVenueManageOverview(userId: string, venueProfileId: string) {
  const { venueProfile, accessRole } = await getManageableVenueAccess(userId, venueProfileId);
  const now = new Date();

  const [tables, upcomingReservations, activeLoans, overdueLoans] = await Promise.all([
    prisma.venueTable.findMany({
      where: { venueProfileId, isActive: true },
      select: { capacity: true },
    }),
    prisma.venueReservation.count({
      where: {
        table: { venueProfileId },
        status: 'CONFIRMED',
        startAt: { gte: now },
      },
    }),
    prisma.venueGameLoan.count({
      where: { venueProfileId, status: 'BORROWED' },
    }),
    prisma.venueGameLoan.count({
      where: { venueProfileId, status: 'BORROWED', dueAt: { lt: now } },
    }),
  ]);

  const totalSeats = tables.reduce((sum, table) => sum + table.capacity, 0);

  return {
    venueProfile,
    accessRole,
    counts: {
      activeTables: tables.length,
      totalSeats,
      upcomingReservations,
      activeLoans,
      overdueLoans,
    },
  };
}
