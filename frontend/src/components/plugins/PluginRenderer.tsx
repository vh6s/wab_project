import { useState, useCallback } from 'react'
import type { PluginUiSchema } from '../../types/plugin'
import { MiniAppSandbox } from './MiniAppSandbox'

interface PluginRendererProps {
  schema: PluginUiSchema
  state?: Record<string, unknown>
  onStateChange?: (newState: Record<string, unknown>) => void
  readOnly?: boolean
  currentUserId?: string
  participants?: Array<{ id: string; username: string; avatarUrl?: string | null; role?: string }>
  sessionId?: string
  isHost?: boolean
  isParticipant?: boolean
  isPaused?: boolean
  onTogglePause?: () => void
  hostId?: string
}

export function PluginRenderer({
  schema,
  state: externalState,
  onStateChange,
  readOnly = false,
  currentUserId = 'self',
  participants = [],
  isHost = false,
  isPaused = false,
}: PluginRendererProps) {
  const [internalState, setInternalState] = useState<Record<string, unknown>>({})
  const currentState = externalState ?? internalState

  const handleStateChange = useCallback(
    (newState: Record<string, unknown>) => {
      setInternalState(newState)
      onStateChange?.(newState)
    },
    [onStateChange]
  )

  const rawHtml = schema?.html || ''

  if (!rawHtml.trim()) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-950 p-6 text-center text-xs text-slate-500">
        Herní plugin neobsahuje žádný spustitelný HTML kód.
      </div>
    )
  }

  return (
    <MiniAppSandbox
      html={rawHtml}
      state={currentState}
      onStateChange={handleStateChange}
      readOnly={readOnly}
      currentUserId={currentUserId}
      participants={participants}
      isHost={isHost}
      isPaused={isPaused}
      className="w-full"
      minHeight={520}
    />
  )
}
