import type { GameGroup } from './api'
import type { ListingCondition } from './bazaar'
import type { TournamentFormat, TournamentStatus } from './tournament'
import type { VenueGameLoan, VenueReservation } from './venue'

export type MatchOutcome = 'WIN' | 'DRAW' | 'LOSS'

export interface ProfilePlayerInfo {
  id: string
  email: string
  username: string
  role: string
  avatarUrl: string | null
  bio: string | null
  createdAt: string
  updatedAt: string
}

export interface PlayerOverallStats {
  totalMatches: number
  wins: number
  draws: number
  losses: number
  winRatePercent: number
  totalPlaytimeMinutes: number
  totalPlaytimeHours: number
  uniqueGamesPlayed: number
  highestScore: number | null
  averageScore: number | null
}

export interface MostPlayedGameStat {
  gameId: string
  title: string
  category: string | null
  imageUrl: string | null
  matchesPlayed: number
  wins: number
  draws: number
  losses: number
  winRatePercent: number
  totalPlaytimeMinutes: number
  bestScore: number | null
  lastPlayedAt: string
}

export interface FrequentPlayerStat {
  userId: string
  username: string
  avatarUrl: string | null
  matchesTogether: number
  myWins: number
  theirWins: number
}

export interface RecentPlayerMatch {
  id: string
  source: 'SESSION' | 'TOURNAMENT'
  sessionId: string | null
  tournamentId: string | null
  title: string
  game: {
    id: string
    title: string
    category: string | null
    imageUrl: string | null
  }
  outcome: MatchOutcome
  myScore: number | null
  durationMinutes: number | null
  playedAt: string
  opponents: Array<{
    userId: string
    username: string
    avatarUrl: string | null
    score: number | null
    isWinner: boolean
  }>
}

export interface RecentPlayerTournament {
  tournamentId: string
  title: string
  format: TournamentFormat
  status: TournamentStatus
  finalRank: number | null
  seed: number | null
  startTime: string
  game: {
    id: string
    title: string
    imageUrl: string | null
  }
}

export interface PlayerTournamentStats {
  tournamentsEntered: number
  tournamentsCompleted: number
  championships: number
  podiumFinishes: number
  matchesPlayed: number
  matchWins: number
  matchDraws: number
  matchLosses: number
  winRatePercent: number
  recentTournaments: RecentPlayerTournament[]
}

export interface ProfileCollectionItem {
  id: string
  isOwned: boolean
  isFavorite: boolean
  inWishlist: boolean
  rating: number | null
  updatedAt: string
  game: {
    id: string
    title: string
    category: string | null
    imageUrl: string | null
    minPlayers: number
    maxPlayers: number
    playTimeMinutes: number | null
    averageRating: number | null
  }
}

export interface ProfileCollectionData {
  summary: {
    totalOwned: number
    totalFavorites: number
    totalWishlist: number
  }
  items: ProfileCollectionItem[]
}

export interface ProfileBazaarListing {
  id: string
  title: string
  price: number
  city: string | null
  condition: ListingCondition
  createdAt: string
  game: {
    id: string
    title: string
    imageUrl: string | null
  } | null
}

export interface PlayerProfileResponse {
  player: ProfilePlayerInfo
  overallStats: PlayerOverallStats
  mostPlayedGames: MostPlayedGameStat[]
  frequentPlayers: FrequentPlayerStat[]
  recentMatches: RecentPlayerMatch[]
  tournamentStats: PlayerTournamentStats
  collection: ProfileCollectionData
  groups?: Array<{
    role: 'OWNER' | 'MEMBER'
    joinedAt: string
    group: GameGroup
  }>
  upcomingReservations?: VenueReservation[]
  activeLoans?: VenueGameLoan[]
  activeListings?: ProfileBazaarListing[]
}

export interface UpdateProfilePayload {
  username?: string
  bio?: string | null
  avatarUrl?: string | null
}
