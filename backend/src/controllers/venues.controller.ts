import type { Request, Response } from 'express';
import type {
  CreateVenueReservationInput,
  CreateVenueGameLoanInput,
  CreateVenueTableInput,
  CreateVenueProfileInput,
  InviteVenueEmployeeInput,
  UpdateVenueProfileInput,
  UpdateVenueBookingSettingsInput,
  UpdateVenueTableInput,
} from '../schemas/venues.schema.js';
import {
  venueAvailabilityQuerySchema,
  venueProfileListQuerySchema,
  venueReservationsListQuerySchema,
  venueStatisticsQuerySchema,
} from '../schemas/venues.schema.js';
import * as venueAccessService from '../services/venue-access.service.js';
import * as venueEmployeesService from '../services/venue-employees.service.js';
import * as venueGameLoansService from '../services/venue-game-loans.service.js';
import * as venueAvailabilityService from '../services/venue-availability.service.js';
import * as venueBookingSettingsService from '../services/venue-booking-settings.service.js';
import * as venueReservationManagementService from '../services/venue-reservation-management.service.js';
import * as venueReservationsService from '../services/venue-reservations.service.js';
import * as venueStatisticsService from '../services/venue-statistics.service.js';
import * as venuesService from '../services/venues.service.js';
import { VenueProfileServiceError } from '../services/venues.service.js';

function handleVenueProfileServiceError(error: unknown, res: Response): boolean {
  if (!(error instanceof VenueProfileServiceError)) return false;
  res.status(error.status).json({ error: error.message });
  return true;
}

export async function createVenueProfile(
  req: Request<{}, {}, CreateVenueProfileInput>,
  res: Response
): Promise<void> {
  try {
    const venueProfile = await venuesService.createVenueProfile(req.body);
    res.status(201).json({ venueProfile });
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function getVenueProfiles(req: Request, res: Response): Promise<void> {
  const query = venueProfileListQuerySchema.parse(req.query);
  const result = await venuesService.listPublishedVenueProfiles(query);
  res.json(result);
}

export async function getMyVenueProfiles(req: Request, res: Response): Promise<void> {
  const venueProfiles = await venuesService.listOwnedVenueProfiles(req.user!.id);
  res.json({ venueProfiles });
}

export async function getVenueProfile(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  const venueProfile = await venuesService.getPublishedVenueProfile(req.params.id);
  if (!venueProfile) {
    res.status(404).json({ error: 'Venue profile not found.' });
    return;
  }
  const viewerAccess = await venueAccessService.getViewerVenueAccess(req.user?.id, req.params.id);
  res.json({ venueProfile, viewerAccess });
}

export async function updateVenueProfile(
  req: Request<{ id: string }, {}, UpdateVenueProfileInput>,
  res: Response
): Promise<void> {
  try {
    const venueProfile = await venuesService.updateOwnedVenueProfile(
      req.user!.id,
      req.params.id,
      req.body
    );
    res.json({ venueProfile });
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function publishVenueProfile(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  try {
    const venueProfile = await venuesService.publishOwnedVenueProfile(req.user!.id, req.params.id);
    res.json({ venueProfile });
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function inviteVenueEmployee(
  req: Request<{ id: string }, {}, InviteVenueEmployeeInput>,
  res: Response
): Promise<void> {
  try {
    const employee = await venueEmployeesService.inviteVenueEmployee(
      req.user!.id,
      req.params.id,
      req.body
    );
    res.status(201).json({ employee });
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function getVenueEmployees(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  try {
    const employees = await venueEmployeesService.listVenueEmployees(req.user!.id, req.params.id);
    res.json({ employees });
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function deleteVenueEmployee(
  req: Request<{ id: string; userId: string }>,
  res: Response
): Promise<void> {
  try {
    await venueEmployeesService.removeVenueEmployee(req.user!.id, req.params.id, req.params.userId);
    res.status(204).end();
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function getMyVenueInvitations(req: Request, res: Response): Promise<void> {
  const invitations = await venueEmployeesService.listMyVenueInvitations(req.user!.id);
  res.json({ invitations });
}

export async function acceptVenueInvitation(
  req: Request<{ venueProfileId: string }>,
  res: Response
): Promise<void> {
  try {
    const employee = await venueEmployeesService.acceptVenueInvitation(
      req.user!.id,
      req.params.venueProfileId
    );
    res.json({ employee });
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function getMyVenueMemberships(req: Request, res: Response): Promise<void> {
  const memberships = await venueEmployeesService.listMyVenueMemberships(req.user!.id);
  res.json({ memberships });
}

export async function getVenueBookingSettings(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  try {
    const settings = await venueBookingSettingsService.getVenueBookingSettings(
      req.user!.id,
      req.params.id
    );
    res.json({ settings });
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function updateVenueBookingSettings(
  req: Request<{ id: string }, {}, UpdateVenueBookingSettingsInput>,
  res: Response
): Promise<void> {
  try {
    const settings = await venueBookingSettingsService.updateVenueBookingSettings(
      req.user!.id,
      req.params.id,
      req.body
    );
    res.json({ settings });
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function createVenueTable(
  req: Request<{ id: string }, {}, CreateVenueTableInput>,
  res: Response
): Promise<void> {
  try {
    const table = await venueBookingSettingsService.createVenueTable(
      req.user!.id,
      req.params.id,
      req.body
    );
    res.status(201).json({ table });
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function setVenueTableActive(
  req: Request<{ id: string; tableId: string }, {}, UpdateVenueTableInput>,
  res: Response
): Promise<void> {
  try {
    const table = await venueBookingSettingsService.updateVenueTable(
      req.user!.id,
      req.params.id,
      req.params.tableId,
      req.body
    );
    res.json({ table });
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function getVenueAvailability(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  try {
    const query = venueAvailabilityQuerySchema.parse(req.query);
    const result = await venueAvailabilityService.getVenueAvailability(req.params.id, query);
    res.json(result);
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function createVenueReservation(
  req: Request<{ id: string }, {}, CreateVenueReservationInput>,
  res: Response
): Promise<void> {
  try {
    const reservation = await venueReservationsService.createVenueReservation(
      req.user!.id,
      req.params.id,
      req.body
    );
    res.status(201).json({ reservation });
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function getMyVenueReservations(req: Request, res: Response): Promise<void> {
  const pagination = venueReservationsListQuerySchema.parse(req.query);
  const result = await venueReservationManagementService.listMyVenueReservations(
    req.user!.id,
    pagination
  );
  res.json(result);
}

export async function borrowVenueGame(
  req: Request<{ id: string }, {}, CreateVenueGameLoanInput>,
  res: Response
): Promise<void> {
  try {
    const loan = await venueGameLoansService.borrowVenueGame(
      req.user!.id,
      req.params.id,
      req.body
    );
    res.status(201).json({ loan });
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function getMyVenueGameLoans(req: Request, res: Response): Promise<void> {
  const pagination = venueReservationsListQuerySchema.parse(req.query);
  const result = await venueGameLoansService.listMyVenueGameLoans(req.user!.id, pagination);
  res.json(result);
}

export async function getVenueGameLoans(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  try {
    const pagination = venueReservationsListQuerySchema.parse(req.query);
    const result = await venueGameLoansService.listVenueGameLoans(
      req.user!.id,
      req.params.id,
      pagination
    );
    res.json(result);
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function returnVenueGameLoan(
  req: Request<{ id: string; loanId: string }>,
  res: Response
): Promise<void> {
  try {
    const loan = await venueGameLoansService.markVenueGameLoanReturned(
      req.user!.id,
      req.params.id,
      req.params.loanId
    );
    res.json({ loan });
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function getVenueStatistics(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  try {
    const { days } = venueStatisticsQuerySchema.parse(req.query);
    const statistics = await venueStatisticsService.getVenueStatistics(
      req.user!.id,
      req.params.id,
      days
    );
    res.json(statistics);
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function getVenueReservations(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  try {
    const pagination = venueReservationsListQuerySchema.parse(req.query);
    const result = await venueReservationManagementService.listVenueReservations(
      req.user!.id,
      req.params.id,
      pagination
    );
    res.json(result);
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function cancelMyVenueReservation(
  req: Request<{ reservationId: string }>,
  res: Response
): Promise<void> {
  try {
    await venueReservationManagementService.cancelMyVenueReservation(
      req.user!.id,
      req.params.reservationId
    );
    res.status(204).end();
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}

export async function cancelVenueReservation(
  req: Request<{ id: string; reservationId: string }>,
  res: Response
): Promise<void> {
  try {
    await venueReservationManagementService.cancelVenueReservation(
      req.user!.id,
      req.params.id,
      req.params.reservationId
    );
    res.status(204).end();
  } catch (error: unknown) {
    if (!handleVenueProfileServiceError(error, res)) throw error;
  }
}
