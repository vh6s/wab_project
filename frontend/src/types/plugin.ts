import type { Game, User } from './api'

export type PluginStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export type WidgetType = 'counter' | 'dice_roller' | 'timer' | 'track' | 'score_table' | 'rule_note'

export interface BaseWidget {
  id: string
  label: string
  description?: string
  color?: 'amber' | 'emerald' | 'blue' | 'purple' | 'rose' | 'slate' | 'cyan'
  scope?: 'shared' | 'per_player'
}

export interface CounterWidget extends BaseWidget {
  type: 'counter'
  min?: number
  max?: number
  step?: number
  defaultValue?: number
  unit?: string
  icon?: string
}

export interface DiceWidget extends BaseWidget {
  type: 'dice_roller'
  diceType?: 'd6' | '2d6' | '6d6' | 'd20' | 'd10' | 'd4' | 'd8' | 'd12' | 'd100'
  gameMode?: 'standard' | 'kcd_farkle'
  diceCount?: number
  customSides?: number
}

export interface TimerWidget extends BaseWidget {
  type: 'timer'
  durationSeconds?: number
  allowCustom?: boolean
}

export interface TrackWidget extends BaseWidget {
  type: 'track'
  min?: number
  max?: number
  step?: number
  defaultValue?: number
  unit?: string
  milestones?: Array<{ value: number; label: string }>
}

export interface ScoreTableWidget extends BaseWidget {
  type: 'score_table'
  columns?: Array<{ id: string; label: string }>
}

export interface RuleNoteWidget extends BaseWidget {
  type: 'rule_note'
  content: string
}

export type PluginWidget =
  | CounterWidget
  | DiceWidget
  | TimerWidget
  | TrackWidget
  | ScoreTableWidget
  | RuleNoteWidget

export interface PluginUiSchema {
  layout?: 'grid' | 'stack' | 'tabs'
  columns?: 1 | 2 | 3 | 4
  title?: string
  description?: string
  widgets: PluginWidget[]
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
  defaultState: Record<string, any> | null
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
  defaultState?: Record<string, any>
}

export interface PluginsListResponse {
  total: number
  plugins: Plugin[]
}

export interface SinglePluginResponse {
  plugin: Plugin
}

