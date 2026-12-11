import type { VenueOpeningHours } from '../types/venue'

export const CZECH_CITY_CENTERS: Array<{ city: string; latitude: number; longitude: number }> = [
  { city: 'Praha', latitude: 50.0755, longitude: 14.4378 },
  { city: 'Brno', latitude: 49.1951, longitude: 16.6068 },
  { city: 'Ostrava', latitude: 49.8209, longitude: 18.2625 },
  { city: 'Plzeň', latitude: 49.7384, longitude: 13.3736 },
  { city: 'Liberec', latitude: 50.7663, longitude: 15.0543 },
  { city: 'Olomouc', latitude: 49.5938, longitude: 17.2509 },
  { city: 'České Budějovice', latitude: 48.9745, longitude: 14.4743 },
  { city: 'Hradec Králové', latitude: 50.2104, longitude: 15.8252 },
  { city: 'Ústí nad Labem', latitude: 50.6607, longitude: 14.0323 },
  { city: 'Pardubice', latitude: 50.0343, longitude: 15.7812 },
  { city: 'Zlín', latitude: 49.2265, longitude: 17.6666 },
  { city: 'Jihlava', latitude: 49.3961, longitude: 15.5912 },
  { city: 'Karlovy Vary', latitude: 50.2327, longitude: 12.8712 },
  { city: 'Znojmo', latitude: 48.8555, longitude: 16.0488 },
  { city: 'Tábor', latitude: 49.4144, longitude: 14.6578 },
]

export const DEFAULT_CZ_MAP_CENTER: [number, number] = [49.8175, 15.473]

function normalizeGeo(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function getEffectiveVenueCoordinates(venue: {
  latitude: number | null
  longitude: number | null
  city: string | null
}): { latitude: number; longitude: number; isApproximate: boolean } | null {
  if (typeof venue.latitude === 'number' && typeof venue.longitude === 'number') {
    return { latitude: venue.latitude, longitude: venue.longitude, isApproximate: false }
  }
  if (!venue.city) return null
  const normalized = normalizeGeo(venue.city)
  const matched = CZECH_CITY_CENTERS.find((entry) => {
    const candidate = normalizeGeo(entry.city)
    return normalized === candidate || normalized.startsWith(candidate)
  })
  return matched
    ? { latitude: matched.latitude, longitude: matched.longitude, isApproximate: true }
    : null
}

export function formatDistanceKm(distanceKm?: number): string | null {
  if (typeof distanceKm !== 'number' || !Number.isFinite(distanceKm)) return null
  if (distanceKm < 1) return `${Math.round(distanceKm * 1000)} m`
  return `${distanceKm.toFixed(1).replace('.', ',')} km`
}

export interface VenueOpenStatus {
  isOpenNow: boolean
  label: string
  tone: 'open' | 'soon' | 'closed' | 'unknown'
}

export function getVenueOpenStatus(
  openingHours: VenueOpeningHours[] | undefined,
  timeZone = 'Europe/Prague'
): VenueOpenStatus {
  if (!openingHours || openingHours.length === 0) {
    return { isOpenNow: false, label: 'Otevírací doba neuvedena', tone: 'unknown' }
  }

  const now = new Date()
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  const localDate = `${values.year}-${values.month}-${values.day}`
  const weekday = new Date(`${localDate}T12:00:00.000Z`).getUTCDay()
  const currentTime = `${values.hour}:${values.minute}`
  const todayHours = openingHours.find((item) => item.weekday === weekday)

  if (!todayHours || todayHours.isClosed || !todayHours.openTime || !todayHours.closeTime) {
    return { isOpenNow: false, label: 'Dnes zavřeno', tone: 'closed' }
  }

  if (currentTime >= todayHours.openTime && currentTime < todayHours.closeTime) {
    return { isOpenNow: true, label: `Otevřeno · do ${todayHours.closeTime}`, tone: 'open' }
  }

  if (currentTime < todayHours.openTime) {
    return {
      isOpenNow: false,
      label: `Dnes ${todayHours.openTime}–${todayHours.closeTime}`,
      tone: 'soon',
    }
  }

  return { isOpenNow: false, label: 'Dnes už zavřeno', tone: 'closed' }
}
