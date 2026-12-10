import type { Request, Response } from 'express';
import type {
  CreateVenueProfileInput,
  InviteVenueEmployeeInput,
  UpdateVenueProfileInput,
} from '../schemas/venues.schema.js';
import {
  venueProfileListQuerySchema,
} from '../schemas/venues.schema.js';
import * as venueEmployeesService from '../services/venue-employees.service.js';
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
  res.json({ venueProfile });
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
