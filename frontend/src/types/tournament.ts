import type { GroupSummary } from './api'

export type TournamentFormat = 'SINGLE_ELIMINATION' | 'ROUND_ROBIN' | 'GROUPS_AND_PLAYOFF'

export type TournamentStatus =
  | 'REGISTRATION'
  | 'GROUP_STAGE'
  | 'PLAYOFF'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'

export type TournamentMatchStage = 'GROUP' | 'PLAYOFF' | 'LEAGUE'

export type TournamentMatchStatus = 'PENDING' | 'READY' | 'IN_PROGRESS' | 'COMPLETED' | 'BYE'

export type TournamentLocationType = 'OFFLINE' | 'ONLINE'

export interface TournamentPublicUser {
  id: string
  username: string
  avatarUrl: string | null
}

export interface TournamentOrganizer extends TournamentPublicUser {
  role: string
}

export interface TournamentGameSummary {
  id: string
  title: string
  imageUrl: string | null
  category?: string | null
  minPlayers?: number
  maxPlayers?: number
}

export interface TournamentPluginSummary {
  id: string
  name: string
  version: string
}

export interface TournamentParticipant {
  id: string
  tournamentId: string
  userId: string
  seed: number | null
  groupName: string | null
  finalRank: number | null
  registeredAt: string
  user: TournamentPublicUser
}

export interface TournamentMatchSessionLink {
  id: string
  inviteCode: string | null
  status: 'LOBBY' | 'IN_PROGRESS' | 'FINISHED' | 'CANCELLED'
}

export interface TournamentMatch {
  id: string
  tournamentId: string
  stage: TournamentMatchStage
  groupName: string | null
  roundNumber: number
  matchOrder: number
  player1Id: string | null
  player2Id: string | null
  player1Score: number | null
  player2Score: number | null
  winnerId: string | null
  isDraw: boolean
  status: TournamentMatchStatus
  nextMatchId: string | null
  nextMatchSlot: number | null
  sessionId: string | null
  completedAt: string | null
  player1: (TournamentParticipant & { user: TournamentPublicUser }) | null
  player2: (TournamentParticipant & { user: TournamentPublicUser }) | null
  winner: (TournamentParticipant & { user: TournamentPublicUser }) | null
  session: TournamentMatchSessionLink | null
}

export interface Tournament {
  id: string
  title: string
  description: string | null
  gameId: string
  pluginId: string | null
  organizerId: string
  groupId?: string | null
  isPublic?: boolean
  group?: GroupSummary | null
  format: TournamentFormat
  status: TournamentStatus
  locationType: TournamentLocationType
  location: string | null
  startTime: string
  endTime: string | null
  minParticipants: number
  maxParticipants: number
  groupCount: number
  advancingPerGroup: number
  rulesNotes: string | null
  prizeDescription: string | null
  createdAt: string
  updatedAt: string
  game: TournamentGameSummary
  plugin: TournamentPluginSummary | null
  organizer: TournamentOrganizer
  _count?: {
    participants: number
    matches: number
  }
}

export interface TournamentDetail extends Tournament {
  participants: TournamentParticipant[]
  matches: TournamentMatch[]
}

export interface TournamentStanding {
  participantId: string
  userId: string
  username: string
  avatarUrl: string | null
  groupName: string | null
  played: number
  wins: number
  draws: number
  losses: number
  points: number
  scoreFor: number
  scoreAgainst: number
  scoreDiff: number
}

export interface TournamentsListResponse {
  items: Tournament[]
  pagination: {
    total: number
    limit: number
    offset: number
  }
}

export interface MyTournamentsResponse {
  items: Tournament[]
}

export interface TournamentDetailResponse {
  tournament: TournamentDetail
  standings: TournamentStanding[]
  groupStandings: Record<string, TournamentStanding[]>
}

export interface CreateTournamentPayload {
  title: string
  description?: string
  gameId: string
  pluginId?: string | null
  groupId?: string | null
  isPublic?: boolean
  format: TournamentFormat
  locationType: TournamentLocationType
  location?: string
  startTime: string
  minParticipants: number
  maxParticipants: number
  groupCount?: number
  advancingPerGroup?: number
  rulesNotes?: string
  prizeDescription?: string
}

export interface RecordMatchResultPayload {
  player1Score?: number
  player2Score?: number
  winnerId?: string | null
  isDraw?: boolean
}

export interface MatchSessionResponse {
  session: {
    id: string
    inviteCode: string | null
    status: string
  }
  alreadyExisted: boolean
}
