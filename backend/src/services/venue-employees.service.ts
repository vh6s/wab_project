import { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import type { InviteVenueEmployeeInput } from '../schemas/venues.schema.js';
import { VenueProfileServiceError, getOwnedVenueProfile } from './venues.service.js';
import { createNotification } from './notifications.service.js';

const venueEmployeeSelect = {
  id: true,
  status: true,
  invitedAt: true,
  acceptedAt: true,
  user: {
    select: {
      id: true,
      username: true,
      email: true,
    },
  },
} as const;

export async function inviteVenueEmployee(
  ownerId: string,
  venueProfileId: string,
  input: InviteVenueEmployeeInput
) {
  const venueProfile = await getOwnedVenueProfile(ownerId, venueProfileId);

  const user = await prisma.user.findFirst({
    where: { email: { equals: input.email, mode: 'insensitive' } },
    select: { id: true, email: true, username: true, isBanned: true },
  });

  if (!user) {
    throw new VenueProfileServiceError('No account was found with that email address.', 404);
  }
  if (user.id === ownerId) {
    throw new VenueProfileServiceError('The venue owner cannot be invited as an employee.', 409);
  }
  if (user.isBanned) {
    throw new VenueProfileServiceError('A suspended user cannot join a venue team.', 409);
  }

  const existing = await prisma.venueProfileEmployee.findUnique({
    where: { venueProfileId_userId: { venueProfileId, userId: user.id } },
    select: { id: true },
  });
  if (existing) {
    throw new VenueProfileServiceError('This user is already invited or belongs to the venue team.', 409);
  }

  try {
    const invited = await prisma.venueProfileEmployee.create({
      data: { venueProfileId, userId: user.id },
      select: venueEmployeeSelect,
    });

    await createNotification({
      userId: user.id,
      type: 'VENUE_EMPLOYEE_INVITED',
      title: 'Pozvánka do týmu herny',
      message: `Byli jste pozváni jako obsluha do herny „${venueProfile.name}“. Pozvánku můžete přijmout ve správě heren.`,
      venueProfileId,
    });

    return invited;
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new VenueProfileServiceError(
        'This user is already invited or belongs to the venue team.',
        409
      );
    }
    throw error;
  }
}

export async function listVenueEmployees(ownerId: string, venueProfileId: string) {
  await getOwnedVenueProfile(ownerId, venueProfileId);

  return prisma.venueProfileEmployee.findMany({
    where: { venueProfileId },
    select: venueEmployeeSelect,
    orderBy: [{ status: 'asc' }, { invitedAt: 'asc' }],
  });
}

export async function listMyVenueInvitations(userId: string) {
  return prisma.venueProfileEmployee.findMany({
    where: { userId, status: 'INVITED' },
    select: {
      id: true,
      status: true,
      invitedAt: true,
      venueProfile: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: { invitedAt: 'desc' },
  });
}

export async function acceptVenueInvitation(userId: string, venueProfileId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isBanned: true },
  });
  if (!user || user.isBanned) {
    throw new VenueProfileServiceError('A suspended user cannot join a venue team.', 409);
  }

  const invitation = await prisma.venueProfileEmployee.findUnique({
    where: { venueProfileId_userId: { venueProfileId, userId } },
    select: { id: true, status: true },
  });
  if (!invitation) {
    throw new VenueProfileServiceError('Venue invitation not found.', 404);
  }
  if (invitation.status !== 'INVITED') {
    throw new VenueProfileServiceError('This venue invitation has already been accepted.', 409);
  }

  return prisma.venueProfileEmployee.update({
    where: { id: invitation.id },
    data: { status: 'ACTIVE', acceptedAt: new Date() },
    select: venueEmployeeSelect,
  });
}

export async function removeVenueEmployee(
  ownerId: string,
  venueProfileId: string,
  userId: string
): Promise<void> {
  await getOwnedVenueProfile(ownerId, venueProfileId);

  const employee = await prisma.venueProfileEmployee.findUnique({
    where: { venueProfileId_userId: { venueProfileId, userId } },
    select: { id: true },
  });
  if (!employee) {
    throw new VenueProfileServiceError('Venue team member or invitation not found.', 404);
  }

  await prisma.venueProfileEmployee.delete({ where: { id: employee.id } });
}

export async function listMyVenueMemberships(userId: string) {
  return prisma.venueProfileEmployee.findMany({
    where: { userId, status: 'ACTIVE' },
    select: {
      id: true,
      status: true,
      acceptedAt: true,
      venueProfile: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: { acceptedAt: 'desc' },
  });
}
