import type { Game } from './api'

export type VenueProfileStatus = 'SETUP_REQUIRED' | 'PUBLISHED'
export type VenueEmployeeStatus = 'INVITED' | 'ACTIVE'

export interface VenueProfileGame {
  id: string
  gameId: string
  availableToPlay: boolean
  availableToRent: boolean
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
