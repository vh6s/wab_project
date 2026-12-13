export interface User {
  id: string
  email: string
  username: string
  role: string
  avatarUrl: string | null
  bio: string | null
  createdAt: string
  updatedAt: string
}

export interface GroupSummary {
  id: string
  name: string
  visibility: 'PUBLIC' | 'PRIVATE'
}

export type AppNotificationType =
  | 'VENUE_OWNER_INVITED'
  | 'VENUE_EMPLOYEE_INVITED'
  | 'VENUE_RESERVATION_CANCELLED'
  | 'GROUP_SESSION_CREATED'
  | 'GROUP_TOURNAMENT_CREATED'
  | 'BAZAAR_MESSAGE_RECEIVED'
  | 'TOURNAMENT_STARTED'
  | 'SESSION_PLAYER_JOINED'

export interface AppNotification {
  id: string
  type: AppNotificationType
  title: string
  message: string
  venueProfileId: string | null
  groupId: string | null
  sessionId: string | null
  tournamentId: string | null
  bazaarListingId: string | null
  readAt: string | null
  createdAt: string
}

export interface Game {
  id: string
  bggId?: number | null
  title: string
  description: string | null
  minPlayers: number
  maxPlayers: number
  playTimeMinutes: number | null
  minAge: number | null
  category: string | null
  imageUrl: string | null
  yearPublished?: number | null
  bggRank?: number | null
  bayesAverage?: number | null
  averageRating?: number | null
  usersRated?: number
  isExpansion?: boolean
  abstractsRank?: number | null
  cgsRank?: number | null
  childrensGamesRank?: number | null
  familyGamesRank?: number | null
  partyGamesRank?: number | null
  strategyGamesRank?: number | null
  thematicRank?: number | null
  wargamesRank?: number | null
  createdAt: string
  updatedAt: string
  _count?: {
    sessions?: number
    plugins?: number
  }
}

export interface GamesListResponse {
  total: number
  page: number
  limit: number
  totalPages: number
  games: Game[]
}

export interface GameAnalytics {
  game: {
    id: string
    title: string
    category: string | null
    imageUrl: string | null
    minPlayers: number
    maxPlayers: number
    estimatedPlaytimeMinutes: number | null
    minAge: number | null
    approvedPluginsCount: number
    approvedPlugins: Array<{
      id: string
      name: string
      version: string
      description: string | null
    }>
  }
  sessionMetrics: {
    totalSessions: number
    completedMatches: number
    activeSessions: number
    cancelledSessions: number
    onlineSessionsCount: number
    offlineSessionsCount: number
  }
  playerMetrics: {
    uniquePlayersCount: number
    averagePlayersPerSession: number
    playerCountDistribution: Record<string, number>
  }
  playtimeMetrics: {
    totalPlaytimeMinutes: number
    totalPlaytimeHours: number
    averageActualDurationMinutes: number | null
    estimatedPlaytimeMinutes: number | null
    durationDifferencePercent: number | null
  }
  hallOfFame: Array<{
    userId: string
    username: string
    avatarUrl: string | null
    wins: number
    matchesPlayed: number
    winRatePercent: number
    averageScore: number | null
  }>
}

export interface ChatMessage {
  id: string
  sender: {
    id: string
    username: string
    avatarUrl: string | null
  }
  type?: 'TEXT' | 'SESSION_CREATED' | 'TOURNAMENT_CREATED'
  content: string
  sessionId?: string | null
  tournamentId?: string | null
  session?: {
    id: string
    title: string
    startTime: string
    status: string
    game: {
      id: string
      title: string
    }
  } | null
  tournament?: {
    id: string
    title: string
    startTime: string
    status: string
    game: {
      id: string
      title: string
    }
  } | null
  createdAt: string
}

export interface SessionMessage extends ChatMessage {
  sessionId: string
  senderId: string
}

export interface GroupMessage extends ChatMessage {
  groupId: string
  senderId: string
}

export interface SessionTurnParticipant {
  userId: string
  username: string
  avatarUrl: string | null
}

export interface SessionTurnState {
  currentUserId: string
  currentUsername: string
  roundNumber: number
  turnIndex: number
  turnOrder: SessionTurnParticipant[]
  turnStartedAt: string
  turnTimeoutSeconds?: number
}

export interface SessionTurnResponse {
  turn: SessionTurnState
  isMyTurn: boolean
  canPassTurn: boolean
  currentRound: number
  isPaused?: boolean
}

export interface GameSession {
  id: string
  title: string
  description: string | null
  gameId: string
  game: Game
  pluginId: string | null
  plugin?: {
    id: string
    name: string
    version: string
    uiSchema: {
      html: string
    }
    defaultState?: Record<string, unknown> | null
  } | null
  hostId: string
  host: {
    id: string
    username: string
    avatarUrl: string | null
  }
  groupId?: string | null
  group?: GroupSummary | null
  isPublic?: boolean
  inviteCode: string
  startTime: string
  endTime: string | null
  locationType: 'OFFLINE' | 'ONLINE'
  location: string | null
  minPlayers: number
  maxPlayers: number
  status: 'OPEN' | 'FULL' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
  experienceLevel: 'ALL' | 'BEGINNER' | 'EXPERIENCED' | 'COMPETITIVE'
  gameState?: {
    turn?: SessionTurnState
    [key: string]: unknown
  } | null
  participants: Array<{
    id: string
    userId: string
    role: 'HOST' | 'PLAYER'
    status: 'JOINED' | 'PENDING' | 'REJECTED'
    score: number | null
    isWinner: boolean
    user: {
      id: string
      username: string
      avatarUrl: string | null
    }
  }>
  createdAt: string
  _count?: {
    participants?: number
    messages?: number
  }
}

export interface ApiErrorResponse {
  error: string
  details?: Array<{ field: string; message: string }>
}

export interface UserGameCollectionItem {
  id: string
  userId: string
  gameId: string
  game: Game
  isOwned: boolean
  isFavorite: boolean
  inWishlist: boolean
  rating: number | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface UserGameCollectionStatus {
  isOwned: boolean
  isFavorite: boolean
  inWishlist: boolean
  rating: number | null
  notes: string | null
}

export interface UserCollectionResponse {
  summary: {
    totalItems: number
    totalOwned: number
    totalFavorites: number
    totalWishlist: number
  }
  items: UserGameCollectionItem[]
}

export interface GameGroup {
  id: string
  name: string
  description: string | null
  visibility: 'PUBLIC' | 'PRIVATE'
  ownerId: string
  owner: {
    id: string
    username: string
    avatarUrl: string | null
  }
  createdAt: string
  updatedAt: string
  _count: {
    members: number
  }
}

export interface MyGroupsResponse {
  groups: Array<{
    role: 'OWNER' | 'MEMBER'
    joinedAt: string
    group: GameGroup
  }>
}

export interface GroupsListResponse {
  groups: GameGroup[]
  pagination: {
    total: number
    limit: number
    offset: number
  }
}

export interface GroupMemberItem {
  id: string
  userId: string
  role: 'OWNER' | 'MEMBER'
  status: 'JOINED' | 'PENDING' | 'REJECTED'
  joinedAt: string
  user: {
    id: string
    username: string
    avatarUrl: string | null
  }
}
