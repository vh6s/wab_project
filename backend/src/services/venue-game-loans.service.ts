import { prisma } from '../db.js';
import type {
  CreateVenueGameLoanInput,
  VenueReservationsListQuery,
} from '../schemas/venues.schema.js';
import { VenueProfileServiceError } from './venues.service.js';
import { getManageableVenueAccess } from './venue-access.service.js';
import { venueGameLoanSelect } from './venue-game-loan.select.js';

const LOAN_PERIOD_DAYS = 7;

function withOverdueStatus<T extends { status: string; dueAt: Date }>(loan: T) {
  return {
    ...loan,
    isOverdue: loan.status === 'BORROWED' && loan.dueAt < new Date(),
  };
}

export async function borrowVenueGame(
  userId: string,
  venueProfileId: string,
  input: CreateVenueGameLoanInput
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isBanned: true },
  });
  if (!user || user.isBanned) {
    throw new VenueProfileServiceError('Tento účet nemůže vypůjčovat hry.', 409);
  }

  return prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "venue_profiles" WHERE "id" = ${venueProfileId} FOR UPDATE
    `;

    const venueGame = await transaction.venueProfileGame.findUnique({
      where: {
        venueProfileId_gameId: {
          venueProfileId,
          gameId: input.gameId,
        },
      },
      select: {
        copyCount: true,
        availableToRent: true,
        venueProfile: { select: { status: true } },
      },
    });
    if (!venueGame) {
      throw new VenueProfileServiceError('Tato hra není v nabídce herny.', 404);
    }
    if (!venueGame.availableToRent || venueGame.venueProfile.status !== 'PUBLISHED') {
      throw new VenueProfileServiceError('Tuto hru nelze z herny vypůjčit.', 409);
    }

    const activeLoanCount = await transaction.venueGameLoan.count({
      where: { venueProfileId, gameId: input.gameId, status: 'BORROWED' },
    });
    if (activeLoanCount >= venueGame.copyCount) {
      throw new VenueProfileServiceError('Všechny kopie této hry jsou už vypůjčené.', 409);
    }

    const borrowedAt = new Date();
    const dueAt = new Date(borrowedAt.getTime() + LOAN_PERIOD_DAYS * 24 * 60 * 60 * 1000);
    const loan = await transaction.venueGameLoan.create({
      data: {
        venueProfileId,
        gameId: input.gameId,
        userId,
        borrowedAt,
        dueAt,
      },
      select: venueGameLoanSelect,
    });
    return withOverdueStatus(loan);
  });
}

export async function listMyVenueGameLoans(
  userId: string,
  pagination: VenueReservationsListQuery
) {
  const where = { userId };
  const [loans, total] = await Promise.all([
    prisma.venueGameLoan.findMany({
      where,
      select: venueGameLoanSelect,
      orderBy: { borrowedAt: 'desc' },
      skip: pagination.offset,
      take: pagination.limit,
    }),
    prisma.venueGameLoan.count({ where }),
  ]);
  return {
    loans: loans.map(withOverdueStatus),
    pagination: { ...pagination, total },
  };
}

export async function listVenueGameLoans(
  actorId: string,
  venueProfileId: string,
  pagination: VenueReservationsListQuery
) {
  await getManageableVenueAccess(actorId, venueProfileId);
  const where = { venueProfileId, status: 'BORROWED' as const };
  const [loans, total] = await Promise.all([
    prisma.venueGameLoan.findMany({
      where,
      select: venueGameLoanSelect,
      orderBy: { dueAt: 'asc' },
      skip: pagination.offset,
      take: pagination.limit,
    }),
    prisma.venueGameLoan.count({ where }),
  ]);
  return {
    loans: loans.map(withOverdueStatus),
    pagination: { ...pagination, total },
  };
}

export async function markVenueGameLoanReturned(
  actorId: string,
  venueProfileId: string,
  loanId: string
) {
  await getManageableVenueAccess(actorId, venueProfileId);

  return prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "venue_profiles" WHERE "id" = ${venueProfileId} FOR UPDATE
    `;
    const loan = await transaction.venueGameLoan.findFirst({
      where: { id: loanId, venueProfileId },
      select: { id: true, status: true },
    });
    if (!loan) {
      throw new VenueProfileServiceError('Výpůjčka nebyla nalezena.', 404);
    }
    if (loan.status === 'RETURNED') {
      throw new VenueProfileServiceError('Tato hra už byla označena jako vrácená.', 409);
    }

    const returnedLoan = await transaction.venueGameLoan.update({
      where: { id: loanId },
      data: { status: 'RETURNED', returnedAt: new Date() },
      select: venueGameLoanSelect,
    });
    return withOverdueStatus(returnedLoan);
  });
}
