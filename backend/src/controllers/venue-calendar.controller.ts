import type { Request, Response } from 'express';
import {
  type AdminUpdateVenueProfileInput,
  venueAvailabilityCalendarQuerySchema,
  venueGeocodeQuerySchema,
  venueReverseGeocodeQuerySchema,
  venueScheduleQuerySchema,
} from '../schemas/venues.schema.js';
import * as venueAccessService from '../services/venue-access.service.js';
import * as venueAdminService from '../services/venue-admin.service.js';
import * as venueBookingSettingsService from '../services/venue-booking-settings.service.js';
import * as venueCalendarService from '../services/venue-calendar.service.js';
import * as venueLocationService from '../services/venue-location.service.js';
import { VenueProfileServiceError } from '../services/venues.service.js';

function handleServiceError(error: unknown, res: Response): boolean {
  if (!(error instanceof VenueProfileServiceError)) return false;
  res.status(error.status).json({ error: error.message });
  return true;
}

export async function geocodeVenues(req: Request, res: Response): Promise<void> {
  const { q } = venueGeocodeQuerySchema.parse(req.query);
  const results = await venueLocationService.geocodeLocationQuery(q);
  res.json({ results });
}

export async function reverseGeocodeVenue(req: Request, res: Response): Promise<void> {
  const { lat, lng } = venueReverseGeocodeQuerySchema.parse(req.query);
  const location = await venueLocationService.reverseGeocodeCoordinates(lat, lng);
  res.json({ location });
}

export async function getVenueAvailabilityCalendar(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  try {
    const query = venueAvailabilityCalendarQuerySchema.parse(req.query);
    const result = await venueCalendarService.getVenueAvailabilityCalendar(req.params.id, query);
    res.json(result);
  } catch (error: unknown) {
    if (!handleServiceError(error, res)) throw error;
  }
}

export async function getVenueManageOverview(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  try {
    const overview = await venueAccessService.getVenueManageOverview(req.user!.id, req.params.id);
    res.json(overview);
  } catch (error: unknown) {
    if (!handleServiceError(error, res)) throw error;
  }
}

export async function getVenueDailySchedule(
  req: Request<{ id: string }>,
  res: Response
): Promise<void> {
  try {
    const query = venueScheduleQuerySchema.parse(req.query);
    const schedule = await venueCalendarService.getVenueDailySchedule(
      req.user!.id,
      req.params.id,
      query
    );
    res.json(schedule);
  } catch (error: unknown) {
    if (!handleServiceError(error, res)) throw error;
  }
}

export async function deleteVenueTable(
  req: Request<{ id: string; tableId: string }>,
  res: Response
): Promise<void> {
  try {
    await venueBookingSettingsService.deleteVenueTable(
      req.user!.id,
      req.params.id,
      req.params.tableId
    );
    res.status(204).end();
  } catch (error: unknown) {
    if (!handleServiceError(error, res)) throw error;
  }
}

export async function adminGetVenueProfiles(_req: Request, res: Response): Promise<void> {
  const result = await venueAdminService.adminListVenueProfiles();
  res.json(result);
}

export async function adminUpdateVenueProfile(
  req: Request<{ id: string }, {}, AdminUpdateVenueProfileInput>,
  res: Response
): Promise<void> {
  try {
    const venueProfile = await venueAdminService.adminUpdateVenueProfile(req.params.id, req.body);
    res.json({ venueProfile });
  } catch (error: unknown) {
    if (!handleServiceError(error, res)) throw error;
  }
}
