import type { Game } from './api'

export type VenueProfileStatus = 'SETUP_REQUIRED' | 'PUBLISHED'
export type VenueEmployeeStatus = 'INVITED' | 'ACTIVE'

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

export interface VenueProfile {
  id: string
  name: string
  ownerId?: string
  description: string | null
  address: string | null
  city: string | null
  contactEmail: string | null
  phone: string | null
  website: string | null
  timeZone: string
  status: VenueProfileStatus
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  games: VenueProfileGame[]
}

export interface VenueProfilesListResponse {
  venueProfiles: VenueProfile[]
  pagination: {
    total: number
    limit: number
    offset: number
  }
}

export interface VenueEmployee {
  id: string
  status: VenueEmployeeStatus
  invitedAt: string
  acceptedAt: string | null
  user: {
    id: string
    username: string
    email: string
  }
}

export interface VenueInvitation {
  id: string
  status: 'INVITED'
  invitedAt: string
  venueProfile: {
    id: string
    name: string
  }
}

export interface VenueMembership {
  id: string
  status: 'ACTIVE'
  acceptedAt: string | null
  venueProfile: {
    id: string
    name: string
  }
}

export interface VenueTable {
  id: string
  name: string
  capacity: number
  isActive: boolean
}

export interface VenueOpeningHours {
  weekday: number
  isClosed: boolean
  openTime: string | null
  closeTime: string | null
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

export type VenueReservationStatus = 'CONFIRMED' | 'CANCELLED'

export interface VenueReservation {
  id: string
  startAt: string
  endAt: string
  partySize: number
  status: VenueReservationStatus
  table: Pick<VenueTable, 'id' | 'name' | 'capacity'> & {
    venueProfile: {
      id: string
      name: string
      city: string | null
      timeZone: string
    }
  }
  user: {
    id: string
    username: string
  }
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
  venueProfile: {
    id: string
    name: string
    city: string | null
    timeZone: string
  }
  user: {
    id: string
    username: string
  }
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
    days: VenueStatisticsWindowDays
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
