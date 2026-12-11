import type { VenueAvailabilitySlot } from '../types/venue'

export const WEEKDAY_SHORT_CZ = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne']
export const WEEKDAY_NAMES_DB = ['Neděle', 'Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota']

export function getLocalDateString(timeZone = 'Europe/Prague', daysAhead = 0): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  const local = new Date(`${values.year}-${values.month}-${values.day}T12:00:00.000Z`)
  local.setUTCDate(local.getUTCDate() + daysAhead)
  return local.toISOString().slice(0, 10)
}

export function getMonthLabelCz(month: string): string {
  const [year, m] = month.split('-').map(Number)
  const dt = new Date(Date.UTC(year || 2026, (m || 1) - 1, 15))
  const formatted = new Intl.DateTimeFormat('cs-CZ', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt)
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

export function shiftMonthString(month: string, delta: number): string {
  const [year, m] = month.split('-').map(Number)
  const dt = new Date(Date.UTC(year || 2026, (m || 1) - 1 + delta, 1))
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`
}

export function formatTimeInZone(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(new Date(value))
}

export function formatLongDateCz(isoDate: string): string {
  const dt = new Date(`${isoDate}T12:00:00.000Z`)
  return new Intl.DateTimeFormat('cs-CZ', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(dt)
}

export function buildMondayFirstMonthGrid(month: string): Array<string | null> {
  const [year, m] = month.split('-').map(Number)
  const firstDay = new Date(Date.UTC(year || 2026, (m || 1) - 1, 1))
  const daysInMonth = new Date(Date.UTC(year || 2026, m || 1, 0)).getUTCDate()
  const startOffset = (firstDay.getUTCDay() + 6) % 7
  const cells: Array<string | null> = Array.from({ length: startOffset }, () => null)
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(`${month}-${String(day).padStart(2, '0')}`)
  }
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

export function getMinutesInZone(isoTimestamp: string, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(isoTimestamp))
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return Number(values.hour) * 60 + Number(values.minute)
}

export function minutesToHm(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function hmToMinutes(hm: string): number {
  const [h = 0, m = 0] = hm.split(':').map(Number)
  return h * 60 + m
}

export function formatDurationLabel(minutes: number): string {
  return minutes % 60 === 0 ? `${minutes / 60} hod.` : `${Math.floor(minutes / 60)} h ${minutes % 60} m`
}

export function groupSlotsByPeriod(slots: VenueAvailabilitySlot[], timeZone: string) {
  const groups: Array<{ label: string; items: VenueAvailabilitySlot[] }> = [
    { label: 'Dopoledne', items: [] },
    { label: 'Odpoledne', items: [] },
    { label: 'Večer', items: [] },
  ]
  for (const slot of slots) {
    const minutes = getMinutesInZone(slot.startAt, timeZone)
    if (minutes < 12 * 60) groups[0]!.items.push(slot)
    else if (minutes < 17 * 60) groups[1]!.items.push(slot)
    else groups[2]!.items.push(slot)
  }
  return groups.filter((group) => group.items.length > 0)
}

export function zonedDateTimeToIso(isoDate: string, hm: string, timeZone: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const [hh, mm] = hm.split(':').map(Number)
  const guessUtcMs = Date.UTC(y || 2026, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(guessUtcMs))
  const v = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  const asUtcMs = Date.UTC(Number(v.year), Number(v.month) - 1, Number(v.day), Number(v.hour) % 24, Number(v.minute), 0)
  return new Date(guessUtcMs + (guessUtcMs - asUtcMs)).toISOString()
}
