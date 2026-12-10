import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { VenueProfileServiceError } from './venues.service.js';

export const MAX_BOOKING_DAYS_AHEAD = 60;
export const BOOKING_STEP_MINUTES = 30;

export function minutesSinceMidnight(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function formatTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(remainingMinutes).padStart(2, '0')}`;
}

export function getLocalDateTime(date: string, time: string, timeZone: string): Date {
  return fromZonedTime(`${date}T${time}:00`, timeZone);
}

export function getVenueWeekday(date: string): number {
  return new Date(`${date}T12:00:00.000Z`).getUTCDay();
}

function shiftDate(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function validateBookingDate(date: string, timeZone: string): void {
  const today = formatInTimeZone(new Date(), timeZone, 'yyyy-MM-dd');
  if (date < today || date > shiftDate(today, MAX_BOOKING_DAYS_AHEAD)) {
    throw new VenueProfileServiceError(
      `Rezervace lze vytvářet nejvýše ${MAX_BOOKING_DAYS_AHEAD} dní dopředu.`,
      400
    );
  }
}
