import { useState, useCallback, useMemo } from 'react'
import type { PluginUiSchema } from '../../types/plugin'
import { MiniAppSandbox } from './MiniAppSandbox'
import {
  KCD_FARKLE_MINIAPP_HTML,
  PRSI_MINIAPP_HTML,
  POKER_MINIAPP_HTML,
} from '../../lib/miniapp-templates'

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
  activePlayerId?: string
  onNextTurn?: () => void
  onSaveScore?: (score: number, isWinner: boolean) => void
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
  activePlayerId,
  onNextTurn,
  onSaveScore,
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

  // Transparently upgrade legacy seeded templates to the modern mockup layouts
  const effectiveHtml = useMemo(() => {
    if (!rawHtml.trim()) return ''
    if (
      rawHtml.includes('CELKOVÉ SKÓRE U STOLU') ||
      rawHtml.includes('Kostky KCD Farkle · Na tahu') ||
      rawHtml.includes('Asistent pro hru v kostky') ||
      (rawHtml.includes('Farkle') && !rawHtml.includes('phaseIndicator'))
    ) {
      return KCD_FARKLE_MINIAPP_HTML
    }
    if (
      rawHtml.includes('Asistent pro hru Prší') ||
      (rawHtml.includes('Prší') && rawHtml.includes('CELKOVÉ SKÓRE'))
    ) {
      return PRSI_MINIAPP_HTML
    }
    if (
      rawHtml.includes('Poker Asistent') ||
      (rawHtml.includes('Poker') && rawHtml.includes('CELKOVÉ SKÓRE'))
    ) {
      return POKER_MINIAPP_HTML
    }
    return rawHtml
  }, [rawHtml])

  if (!effectiveHtml.trim()) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center text-sm text-slate-400">
        Herní plugin neobsahuje žádný spustitelný HTML kód.
      </div>
    )
  }

  return (
    <MiniAppSandbox
      html={effectiveHtml}
      state={currentState}
      onStateChange={handleStateChange}
      readOnly={readOnly}
      currentUserId={currentUserId}
      participants={participants}
      isHost={isHost}
      isPaused={isPaused}
      activePlayerId={activePlayerId}
      onNextTurn={onNextTurn}
      onSaveScore={onSaveScore}
      className="w-full"
    />
  )
}
