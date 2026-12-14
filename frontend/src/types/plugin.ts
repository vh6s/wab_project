export type PluginStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export interface PluginUiSchema {
  html: string // Pure HTML Mini App source code
}

export interface Plugin {
  id: string
  name: string
  description: string | null
  version: string
  gameId: string
  game?: {
    id: string
    title: string
    imageUrl: string | null
  }
  authorId: string
  author?: {
    id: string
    username: string
    avatarUrl: string | null
    bio?: string | null
  }
  status: PluginStatus
  rejectionReason: string | null
  uiSchema: PluginUiSchema
  defaultState: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
  _count?: {
    sessions?: number
  }
}

export interface CreatePluginPayload {
  name: string
  description?: string
  version?: string
  gameId: string
  uiSchema: PluginUiSchema
  defaultState?: Record<string, unknown>
}

export interface PluginsListResponse {
  total: number
  plugins: Plugin[]
  pagination?: {
    total: number
    limit: number
    offset: number
    hasMore: boolean
  }
}

export interface SinglePluginResponse {
  plugin: Plugin
}
