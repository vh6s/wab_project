import type { Game } from './api'

export type VenueProfileStatus = 'SETUP_REQUIRED' | 'PUBLISHED'
export type VenueEmployeeStatus = 'INVITED' | 'ACTIVE'
export type VenueManageAccessRole = 'OWNER' | 'EMPLOYEE'

export interface VenueProfileGame {
  id: string
  gameId: string
  availableToPlay: boolean
  availableToRent: boolean
  copyCount: number
  availableCopies?: number
  game: Pick<
    Game,
    'id' | 'title' | 'imageUrl' | 'category' | 'minPlayers' | 'maxPlayers' | 'playTimeMinutes'
  >
}

export interface VenueOpeningHours {
  weekday: number
  isClosed: boolean
  openTime: string | null
  closeTime: string | null
}

export interface VenueTable {
  id: string
  name: string
  capacity: number
  isActive: boolean
}

export interface VenueProfile {
  id: string
  name: string
  ownerId?: string
  description: string | null
  address: string | null
  city: string | null
  latitude: number | null
  longitude: number | null
  distanceKm?: number
  contactEmail: string | null
  phone: string | null
  website: string | null
  timeZone: string
  status: VenueProfileStatus
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  openingHours?: VenueOpeningHours[]
  tables?: VenueTable[]
  games: VenueProfileGame[]
}

export interface VenueProfilesListResponse {
  venueProfiles: VenueProfile[]
  cities?: string[]
  pagination: { total: number; limit: number; offset: number }
}

export interface VenueViewerAccess {
  canManage: boolean
  role: VenueManageAccessRole | null
}

export interface VenueManageOverview {
  venueProfile: VenueProfile
  accessRole: VenueManageAccessRole
  counts: {
    activeTables: number
    totalSeats: number
    upcomingReservations: number
    activeLoans: number
    overdueLoans: number
  }
}

export interface VenueEmployee {
  id: string
  status: VenueEmployeeStatus
  invitedAt: string
  acceptedAt: string | null
  user: { id: string; username: string; email: string }
}

export interface VenueInvitation {
  id: string
  status: 'INVITED'
  invitedAt: string
  venueProfile: { id: string; name: string }
}

export interface VenueMembership {
  id: string
  status: 'ACTIVE'
  acceptedAt: string | null
  venueProfile: { id: string; name: string }
}

export interface VenueBookingSettings {
  id: string
  timeZone: string
  openingHours: VenueOpeningHours[]
  tables: VenueTable[]
}

export type VenueAvailabilityTable = Pick<VenueTable, 'id' | 'name' | 'capacity'> & {
  isAvailable: boolean
}

export interface VenueAvailabilitySlot {
  startAt: string
  endAt: string
  tables: VenueAvailabilityTable[]
}

export type VenueAvailabilityCalendarDayStatus =
  | 'PAST'
  | 'OUT_OF_RANGE'
  | 'CLOSED'
  | 'NO_CAPACITY'
  | 'AVAILABLE'
  | 'FULL'

export interface VenueAvailabilityCalendarDay {
  date: string
  status: VenueAvailabilityCalendarDayStatus
  availableSlotsCount: number
  totalSlotsCount: number
  openTime: string | null
  closeTime: string | null
}

export interface VenueAvailabilityCalendarResponse {
  month: string
  timeZone: string
  days: VenueAvailabilityCalendarDay[]
}

export type VenueReservationStatus = 'CONFIRMED' | 'CANCELLED'

export interface VenueReservation {
  id: string
  startAt: string
  endAt: string
  partySize: number
  note?: string | null
  status: VenueReservationStatus
  table: Pick<VenueTable, 'id' | 'name' | 'capacity'> & {
    venueProfile: { id: string; name: string; city: string | null; timeZone: string }
  }
  user: { id: string; username: string }
}

export interface VenueDailyScheduleResponse {
  date: string
  timeZone: string
  accessRole: VenueManageAccessRole
  openingHours: VenueOpeningHours[]
  tables: VenueTable[]
  reservations: VenueReservation[]
  monthReservationCounts: Record<string, number>
}

export interface GeocodedLocationResult {
  label: string
  city: string
  latitude: number
  longitude: number
}

export interface ReverseGeocodedLocationResult {
  label: string
  city: string
  address: string
  latitude: number
  longitude: number
}

export interface AdminVenueProfileItem {
  id: string
  name: string
  ownerId: string
  city: string | null
  address: string | null
  latitude: number | null
  longitude: number | null
  status: VenueProfileStatus
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  owner: { id: string; username: string; email: string }
  _count: { games: number; tables: number; employees: number }
}

export type VenueGameLoanStatus = 'BORROWED' | 'RETURNED'

export interface VenueGameLoan {
  id: string
  status: VenueGameLoanStatus
  borrowedAt: string
  dueAt: string
  returnedAt: string | null
  isOverdue: boolean
  game: Pick<Game, 'id' | 'title' | 'imageUrl'>
  venueProfile: { id: string; name: string; city: string | null; timeZone: string }
  user: { id: string; username: string }
}

export type VenueStatisticsWindowDays = 30 | 90 | 365

export interface VenueStatisticsGame {
  gameId: string
  title: string
  copyCount: number
  totalLoans: number
  peakConcurrentLoans: number
  shouldAddCopies: boolean
}

export interface VenueStatisticsReservationDay {
  weekday: number
  count: number
}

export interface VenueStatisticsReservationHour {
  hour: number
  count: number
}

export interface VenueStatisticsWeeklyPoint {
  weekStart: string
  reservations: number
  guests: number
}

export interface VenueStatisticsLoansSummary {
  total: number
  active: number
  overdue: number
  returned: number
  onTimeReturnRate: number | null
  unusedGamesCount: number
}

export interface VenueStatistics {
  period: {
    startAt: string
    endAt: string
  }
  games: VenueStatisticsGame[]
  loans: VenueStatisticsLoansSummary
  reservations: {
    total: number
    confirmed: number
    cancelled: number
    cancellationRate: number
    totalGuests: number
    averagePartySize: number
    seatUtilizationRate: number
    uniqueCustomers: number
    repeatCustomers: number
    repeatCustomerRate: number
    weeklyTrend: VenueStatisticsWeeklyPoint[]
    weekdays: VenueStatisticsReservationDay[]
    startHours: VenueStatisticsReservationHour[]
  }
}
