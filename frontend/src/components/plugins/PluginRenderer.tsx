import { useState, useEffect, useRef, useCallback } from 'react'
import { api, ApiError } from '../../lib/api'
import type { SessionTurnResponse, SessionTurnState, SessionTurnParticipant } from '../../types/api'
import { KcdFarkleDiceView } from './KcdFarkleDiceView'
import type {
  PluginUiSchema,
  PluginWidget,
  CounterWidget,
  DiceWidget,
  TimerWidget,
  TrackWidget,
  ScoreTableWidget,
  RuleNoteWidget,
} from '../../types/plugin'

interface PluginRendererProps {
  schema: PluginUiSchema
  state?: Record<string, any>
  onStateChange?: (newState: Record<string, any>) => void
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
  sessionId,
  isHost = false,
  isParticipant = false,
  isPaused: propIsPaused,
  onTogglePause,
  hostId,
}: PluginRendererProps) {
  // If no external state is controlled, manage internally for live preview / sandbox
  const [internalState, setInternalState] = useState<Record<string, any>>({})
  const currentState = externalState ?? internalState

  // Selected player for per_player widgets
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(currentUserId)

  // Turn state (live from server when sessionId is present, or mock when in preview)
  const [turnData, setTurnData] = useState<SessionTurnResponse | null>(null)
  const [advancing, setAdvancing] = useState(false)
  const [turnError, setTurnError] = useState<string | null>(null)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)

  // Mock turn state for standalone preview / catalog view
  const [mockTurnState, setMockTurnState] = useState<SessionTurnState>(() => {
    const list: SessionTurnParticipant[] =
      participants.length > 0
        ? participants.map((p) => ({ userId: p.id, username: p.username, avatarUrl: p.avatarUrl || null }))
        : [
            {
              userId: 'player_1',
              username: 'Hráč 1 (Vy)',
              avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
            },
            {
              userId: 'player_2',
              username: 'Hráč 2',
              avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
            },
            {
              userId: 'player_3',
              username: 'Hráč 3',
              avatarUrl: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150',
            },
          ]
    return {
      currentUserId: list[0]?.userId || 'player_1',
      currentUsername: list[0]?.username || 'Hráč 1',
      roundNumber: 1,
      turnIndex: 0,
      turnOrder: list,
      turnStartedAt: new Date().toISOString(),
    }
  })

  // 1. Fetch turn from server if inside a live session
  const fetchTurn = useCallback(async () => {
    if (!sessionId) return
    try {
      const res = await api.get<SessionTurnResponse>(`/sessions/${sessionId}/turn`)
      setTurnData(res)
      setTurnError(null)
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status !== 401) {
        // silent fallback
      }
    }
  }, [sessionId])

  useEffect(() => {
    if (!sessionId) return
    fetchTurn()
    const interval = setInterval(fetchTurn, 3000)
    return () => clearInterval(interval)
  }, [sessionId, fetchTurn])

  // Active turn object
  const activeTurn: SessionTurnState = turnData?.turn || mockTurnState
  const effectiveIsPaused = Boolean(propIsPaused !== undefined ? propIsPaused : turnData?.isPaused)
  const isMyTurn = sessionId ? turnData?.isMyTurn ?? (activeTurn.currentUserId === currentUserId) : activeTurn.currentUserId === 'player_1' || activeTurn.currentUserId === currentUserId

  // Keep turn timer ticking
  useEffect(() => {
    if (!activeTurn.turnStartedAt || effectiveIsPaused) return
    const update = () => {
      const diff = Math.max(0, Math.floor((Date.now() - new Date(activeTurn.turnStartedAt).getTime()) / 1000))
      setElapsedSeconds(diff)
    }
    update()
    const interval = setInterval(update, 1000)
    return () => clearInterval(interval)
  }, [activeTurn.turnStartedAt, effectiveIsPaused])

  // Automatically sync per_player tab focus with whoever is on turn
  useEffect(() => {
    if (activeTurn.currentUserId && activeTurn.currentUserId !== selectedPlayerId) {
      setSelectedPlayerId(activeTurn.currentUserId)
    }
  }, [activeTurn.currentUserId])

  // Automatically sync game_round with active turn's round number
  useEffect(() => {
    if (activeTurn?.roundNumber && currentState.game_round !== activeTurn.roundNumber) {
      updateState((prev) => ({ ...prev, game_round: activeTurn.roundNumber }))
    }
  }, [activeTurn?.roundNumber])

  // Turn Action: Next Turn
  const handleNextTurn = async () => {
    if (advancing || effectiveIsPaused) return
    setAdvancing(true)
    setTurnError(null)

    if (sessionId) {
      try {
        await api.post(`/sessions/${sessionId}/turn/next`)
        await fetchTurn()
      } catch (err: unknown) {
        setTurnError(err instanceof ApiError ? err.message : 'Nepodařilo se předat tah.')
      } finally {
        setAdvancing(false)
      }
    } else {
      // Mock preview rotation
      const nextIdx = (mockTurnState.turnIndex + 1) % mockTurnState.turnOrder.length
      const nextPlayer = mockTurnState.turnOrder[nextIdx]!
      const nextRound = nextIdx === 0 ? mockTurnState.roundNumber + 1 : mockTurnState.roundNumber
      setMockTurnState({
        ...mockTurnState,
        turnIndex: nextIdx,
        roundNumber: nextRound,
        currentUserId: nextPlayer.userId,
        currentUsername: nextPlayer.username,
        turnStartedAt: new Date().toISOString(),
      })
      setAdvancing(false)
    }
  }

  // Turn Action: Skip player (e.g. playing Ace in Prší)
  const handleSkipPlayer = async () => {
    if (advancing || effectiveIsPaused) return
    setAdvancing(true)
    setTurnError(null)

    const order = activeTurn.turnOrder || []
    if (order.length < 2) {
      setAdvancing(false)
      return
    }

    const currentIdx = order.findIndex((p) => p.userId === activeTurn.currentUserId)
    const targetIdx = (currentIdx + 2) % order.length
    const targetPlayer = order[targetIdx]!

    if (sessionId) {
      try {
        await api.post(`/sessions/${sessionId}/turn/set`, { targetUserId: targetPlayer.userId })
        await fetchTurn()
      } catch (err: unknown) {
        setTurnError(err instanceof ApiError ? err.message : 'Nepodařilo se přeskočit hráče.')
      } finally {
        setAdvancing(false)
      }
    } else {
      setMockTurnState({
        ...mockTurnState,
        turnIndex: targetIdx,
        currentUserId: targetPlayer.userId,
        currentUsername: targetPlayer.username,
        turnStartedAt: new Date().toISOString(),
      })
      setAdvancing(false)
    }
  }

  // Turn Action: Directly select player on turn
  const handleSelectPlayerTurn = async (targetUserId: string) => {
    if (advancing || effectiveIsPaused || targetUserId === activeTurn.currentUserId) return
    setAdvancing(true)
    setTurnError(null)

    if (sessionId) {
      try {
        await api.post(`/sessions/${sessionId}/turn/set`, { targetUserId })
        await fetchTurn()
      } catch (err: unknown) {
        setTurnError(err instanceof ApiError ? err.message : 'Nepodařilo se předat tah.')
      } finally {
        setAdvancing(false)
      }
    } else {
      const targetIdx = mockTurnState.turnOrder.findIndex((p) => p.userId === targetUserId)
      const targetPlayer = mockTurnState.turnOrder[targetIdx]
      if (targetPlayer) {
        setMockTurnState({
          ...mockTurnState,
          turnIndex: targetIdx,
          currentUserId: targetPlayer.userId,
          currentUsername: targetPlayer.username,
          turnStartedAt: new Date().toISOString(),
        })
      }
      setAdvancing(false)
    }
  }

  const updateState = (updater: (prev: Record<string, any>) => Record<string, any>) => {
    if (readOnly) return
    const newState = updater(currentState)
    if (onStateChange) {
      onStateChange(newState)
    } else {
      setInternalState(newState)
    }
  }

  const getWidgetValue = (widget: PluginWidget, defaultValue: any = 0) => {
    if (widget.scope === 'per_player') {
      const playersState = currentState.players ?? {}
      const targetPlayerState = playersState[selectedPlayerId] ?? {}
      return targetPlayerState[widget.id] ?? defaultValue
    }
    return currentState[widget.id] ?? defaultValue
  }

  const setWidgetValue = (widget: PluginWidget, value: any) => {
    updateState((prev) => {
      if (widget.scope === 'per_player') {
        const players = { ...(prev.players ?? {}) }
        const pState = { ...(players[selectedPlayerId] ?? {}) }
        pState[widget.id] = value
        players[selectedPlayerId] = pState
        return { ...prev, players }
      }
      return { ...prev, [widget.id]: value }
    })
  }

  const getPlayerWins = (userId: string): number => {
    const players = currentState.players ?? {}
    const pState = players[userId] ?? {}
    if (pState.wins !== undefined) return Number(pState.wins) || 0
    if (pState.rounds_won !== undefined) return Number(pState.rounds_won) || 0
    const directWins = currentState.wins ?? {}
    return Number(directWins[userId]) || 0
  }

  const setPlayerWins = (userId: string, newWins: number) => {
    if (readOnly) return
    const safeWins = Math.max(0, newWins)
    updateState((prev) => {
      const players = { ...(prev.players ?? {}) }
      const pState = { ...(players[userId] ?? {}) }
      pState.wins = safeWins
      pState.rounds_won = safeWins
      players[userId] = pState
      const directWins = { ...(prev.wins ?? {}) }
      directWins[userId] = safeWins
      return {
        ...prev,
        players,
        wins: directWins,
      }
    })
  }

  const getColSpanClass = () => {
    const cols = schema.columns || 2
    if (cols === 1) return 'grid-cols-1'
    if (cols === 3) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
    if (cols === 4) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
    return 'grid-cols-1 sm:grid-cols-2'
  }

  const hasPerPlayerWidgets = schema.widgets.some((w) => w.scope === 'per_player')

  const minutes = Math.floor(elapsedSeconds / 60)
  const seconds = elapsedSeconds % 60
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  const playerOrderList = activeTurn.turnOrder || []
  const participantMap = new Map(participants.map((p) => [p.id, p]))

  return (
    <div className="space-y-4">
      {/* ─── Table Seats (Vertical Player Cards in Turn Sequence) ─── */}
      <div className="space-y-2.5 pb-3 border-b border-slate-800/60">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-300">Pořadí u stolu</span>
            <span className="text-slate-600">•</span>
            <span className="text-[11px] text-slate-500 font-mono">Kolo {activeTurn.roundNumber}</span>
            {effectiveIsPaused && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-500/30">
                ⏸ Pozastaveno
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {turnError && <span className="text-[10px] text-red-400 mr-1">⚠️ {turnError}</span>}
            <button
              type="button"
              disabled={advancing || effectiveIsPaused || readOnly}
              onClick={handleNextTurn}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400 active:scale-95 transition-all disabled:opacity-50 shadow-sm"
            >
              <span>Další tah</span>
              <span>➔</span>
            </button>
            <button
              type="button"
              disabled={advancing || effectiveIsPaused || readOnly}
              onClick={handleSkipPlayer}
              className="rounded-lg px-2.5 py-1 text-xs text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors disabled:opacity-50"
              title="Přeskočí dalšího hráče v pořadí (pravidlo Eso)"
            >
              Přeskočit
            </button>
          </div>
        </div>

        {/* Horizontal row of vertical player cards */}
        <div className="flex items-center gap-3 overflow-x-auto py-2.5 px-1">
          {playerOrderList.map((p, idx) => {
            const isActive = p.userId === activeTurn.currentUserId
            const isUser = p.userId === currentUserId || (currentUserId === 'self' && idx === 0)
            const avatar = p.avatarUrl || participantMap.get(p.userId)?.avatarUrl
            const wins = getPlayerWins(p.userId)
            const isHostPlayer =
              p.userId === hostId ||
              participantMap.get(p.userId)?.role === 'HOST' ||
              (currentUserId === 'self' && idx === 0 && !hostId)

            return (
              <div key={p.userId} className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  disabled={advancing || effectiveIsPaused || readOnly}
                  onClick={() => {
                    handleSelectPlayerTurn(p.userId)
                    setSelectedPlayerId(p.userId)
                  }}
                  className={`relative flex flex-col items-center justify-between w-32 sm:w-36 h-44 sm:h-48 p-3 rounded-2xl border transition-all text-center group cursor-pointer ${
                    isActive
                      ? 'border-amber-400 bg-gradient-to-b from-amber-500/20 via-slate-900 to-slate-900 shadow-xl shadow-amber-500/20 ring-1 ring-amber-400'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-800/50 text-slate-400 hover:text-white'
                  }`}
                  title={isActive ? 'Hráč je právě na tahu' : `Předat tah hráči ${p.username}`}
                >
                  {/* Top indicator: Seat number, Host Crown & You badge */}
                  <div className="flex items-center justify-between w-full text-[10px] leading-none">
                    <div className="flex items-center gap-1">
                      <span className={`font-mono font-bold ${isActive ? 'text-amber-400' : 'text-slate-500'}`}>
                        #{idx + 1}
                      </span>
                      {isHostPlayer && (
                        <span title="Hostitel stolu" className="text-xs leading-none select-none">
                          👑
                        </span>
                      )}
                    </div>
                    {isUser ? (
                      <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${
                        isActive ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'text-slate-500 bg-slate-800/80'
                      }`}>
                        VY
                      </span>
                    ) : null}
                  </div>

                  {/* Avatar / Profile photo in middle */}
                  <div className="relative my-0.5">
                    {avatar ? (
                      <img
                        src={avatar}
                        alt={p.username}
                        className={`w-14 h-14 rounded-full object-cover border-2 transition-all ${
                          isActive
                            ? 'border-amber-400 shadow-md shadow-amber-500/30'
                            : 'border-slate-700 group-hover:border-slate-500'
                        }`}
                      />
                    ) : (
                      <div
                        className={`w-14 h-14 rounded-full flex items-center justify-center text-base font-black border-2 transition-all ${
                          isActive
                            ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-md shadow-amber-500/30'
                            : 'bg-slate-800 text-slate-300 border-slate-700 group-hover:border-slate-600'
                        }`}
                      >
                        {p.username.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>

                  {/* Bottom: Username, Interactive Wins counter & turn badge */}
                  <div className="w-full flex flex-col items-center">
                    <p
                      className={`text-xs font-semibold truncate px-1 w-full text-center ${isActive ? 'text-white font-bold' : 'text-slate-300'}`}
                      title={p.username}
                    >
                      {p.username}
                    </p>

                    {/* Interactive Wins Counter */}
                    <div
                      className="mt-1 flex items-center justify-between gap-1 rounded-lg bg-slate-950/70 border border-slate-800/80 px-2 py-0.5 w-full max-w-[110px]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[10px] select-none text-amber-400">🏆</span>
                        <span className="text-[11px] font-bold text-white leading-none">
                          {wins}
                        </span>
                        <span className="text-[9px] text-slate-500 font-medium">
                          {wins === 1 ? 'výhra' : wins >= 2 && wins <= 4 ? 'výhry' : 'výher'}
                        </span>
                      </div>

                      {!readOnly && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          {wins > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setPlayerWins(p.userId, wins - 1)
                              }}
                              className="h-4 w-4 rounded flex items-center justify-center text-[10px] font-bold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                              title="Odebrat výhru"
                            >
                              -
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setPlayerWins(p.userId, wins + 1)
                            }}
                            className="h-4 w-4 rounded bg-amber-500/20 text-amber-300 hover:bg-amber-500 hover:text-slate-950 flex items-center justify-center text-[11px] font-bold transition-all shadow-sm"
                            title="Přidat výhru (+1)"
                          >
                            +
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="mt-1">
                      {isActive ? (
                        <span className="inline-block rounded-md bg-amber-500 px-2 py-0.5 text-[9px] font-black text-slate-950 shadow-sm uppercase tracking-wider">
                          Na tahu
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-500 group-hover:text-slate-400">
                          Čeká
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                {idx < playerOrderList.length - 1 && (
                  <span className="text-slate-600 text-sm font-black select-none">➔</span>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* ─── WIDGETS GRID ─── */}
      <div className={`grid gap-4 ${getColSpanClass()}`}>
        {schema.widgets.map((widget) => {
          switch (widget.type) {
            case 'counter':
              return (
                <CounterWidgetView
                  key={widget.id}
                  widget={widget}
                  value={getWidgetValue(widget, widget.defaultValue ?? 0)}
                  onChange={(val) => setWidgetValue(widget, val)}
                  readOnly={readOnly}
                />
              )
            case 'dice_roller':
              if (widget.diceType === '6d6' || widget.gameMode === 'kcd_farkle') {
                return (
                  <KcdFarkleDiceView
                    key={widget.id}
                    widget={widget}
                    value={getWidgetValue(widget, {})}
                    onChange={(val) => setWidgetValue(widget, val)}
                    readOnly={readOnly}
                    onNextTurn={handleNextTurn}
                    onBankPoints={(points) => {
                      updateState((prev) => {
                        const players = { ...(prev.players ?? {}) }
                        const pState = { ...(players[selectedPlayerId] ?? {}) }
                        const cur = Number(pState.total_score) || 0
                        pState.total_score = cur + points
                        pState.round_points = points
                        players[selectedPlayerId] = pState
                        return {
                          ...prev,
                          players,
                          total_score: (Number(prev.total_score) || 0) + points,
                          round_points: points,
                        }
                      })
                    }}
                  />
                )
              }
              return (
                <DiceWidgetView
                  key={widget.id}
                  widget={widget}
                  value={getWidgetValue(widget, { lastRoll: null, history: [] })}
                  onChange={(val) => setWidgetValue(widget, val)}
                  readOnly={readOnly}
                />
              )
            case 'timer':
              return (
                <TimerWidgetView
                  key={widget.id}
                  widget={widget}
                  value={getWidgetValue(widget, {
                    remainingSeconds: widget.durationSeconds ?? 60,
                    isRunning: false,
                  })}
                  onChange={(val) => setWidgetValue(widget, val)}
                  readOnly={readOnly}
                />
              )
            case 'track':
              if (widget.id === 'game_round' || widget.id.includes('round')) {
                return (
                  <AutomaticRoundTrackerView
                    key={widget.id}
                    widget={widget}
                    currentRound={Number(getWidgetValue(widget, activeTurn.roundNumber || 1))}
                    onChange={(val) => setWidgetValue(widget, val)}
                    readOnly={readOnly}
                  />
                )
              }
              return (
                <TrackWidgetView
                  key={widget.id}
                  widget={widget}
                  value={getWidgetValue(widget, widget.defaultValue ?? widget.min ?? 0)}
                  onChange={(val) => setWidgetValue(widget, val)}
                  readOnly={readOnly}
                />
              )
            case 'score_table':
              return (
                <ScoreTableWidgetView
                  key={widget.id}
                  widget={widget}
                  state={getWidgetValue(widget, {})}
                  onChange={(val) => setWidgetValue(widget, val)}
                  participants={participants}
                  readOnly={readOnly}
                />
              )
            case 'rule_note':
              return <RuleNoteWidgetView key={widget.id} widget={widget} />
            default:
              return null
          }
        })}
      </div>
    </div>
  )
}

/* ========================================================================= */
/* Counter Widget View                                                       */
/* ========================================================================= */

function CounterWidgetView({
  widget,
  value,
  onChange,
  readOnly,
}: {
  widget: CounterWidget
  value: number
  onChange: (val: number) => void
  readOnly: boolean
}) {
  const step = widget.step || 1
  const min = widget.min !== undefined ? widget.min : -Infinity
  const max = widget.max !== undefined ? widget.max : Infinity

  const handleAdjust = (delta: number) => {
    if (readOnly) return
    const nextVal = Math.min(max, Math.max(min, value + delta))
    onChange(nextVal)
  }

  const colorStyles: Record<string, { bg: string; text: string; border: string }> = {
    amber: { bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/30' },
    emerald: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/30' },
    blue: { bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/30' },
    purple: { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/30' },
    rose: { bg: 'bg-rose-500/10', text: 'text-rose-400', border: 'border-rose-500/30' },
    slate: { bg: 'bg-slate-800/40', text: 'text-slate-200', border: 'border-slate-700/60' },
    cyan: { bg: 'bg-cyan-500/10', text: 'text-cyan-400', border: 'border-cyan-500/30' },
  }

  const style = colorStyles[widget.color || 'amber'] || colorStyles.amber

  return (
    <div className={`rounded-2xl border p-4 backdrop-blur-sm transition-all ${style.bg} ${style.border}`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          {widget.icon && <span className="text-xl">{widget.icon}</span>}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">{widget.label}</h4>
            {widget.description && (
              <p className="text-[11px] text-slate-400 leading-tight">{widget.description}</p>
            )}
          </div>
        </div>
        {widget.scope === 'per_player' && (
          <span className="rounded bg-slate-800/80 px-2 py-0.5 text-[9px] font-semibold text-slate-400 border border-slate-700/60">
            Hráč
          </span>
        )}
      </div>

      <div className="flex items-center justify-between pt-1">
        <div className="flex items-baseline gap-1.5">
          <span className="text-3xl font-black text-white">{value}</span>
          {widget.unit && <span className="text-xs font-semibold text-slate-400">{widget.unit}</span>}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={readOnly || value <= min}
            onClick={() => handleAdjust(-step)}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-base font-bold text-white hover:bg-slate-700 active:scale-95 disabled:opacity-40 transition-all border border-slate-700"
          >
            -{step}
          </button>
          <button
            type="button"
            disabled={readOnly || value >= max}
            onClick={() => handleAdjust(step)}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-base font-black text-slate-950 hover:bg-amber-400 active:scale-95 disabled:opacity-40 transition-all shadow-md shadow-amber-500/20"
          >
            +{step}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ========================================================================= */
/* Dice Widget View                                                          */
/* ========================================================================= */

function DiceWidgetView({
  widget,
  value,
  onChange,
  readOnly,
}: {
  widget: DiceWidget
  value: { lastRoll: number | null; history: number[] }
  onChange: (val: any) => void
  readOnly: boolean
}) {
  const diceType = widget.diceType || 'd6'
  const [rolling, setRolling] = useState(false)

  const getSides = () => {
    switch (diceType) {
      case 'd4':
        return 4
      case 'd6':
        return 6
      case 'd8':
        return 8
      case 'd10':
        return 10
      case 'd12':
        return 12
      case 'd20':
        return 20
      case 'd100':
        return 100
      default:
        return 6
    }
  }

  const handleRoll = () => {
    if (readOnly || rolling) return
    setRolling(true)

    setTimeout(() => {
      let roll = 0
      if (diceType === '2d6') {
        const d1 = Math.floor(Math.random() * 6) + 1
        const d2 = Math.floor(Math.random() * 6) + 1
        roll = d1 + d2
      } else {
        const sides = widget.customSides || getSides()
        roll = Math.floor(Math.random() * sides) + 1
      }

      const nextHistory = [roll, ...(value.history || [])].slice(0, 5)
      onChange({
        lastRoll: roll,
        history: nextHistory,
      })
      setRolling(false)
    }, 400)
  }

  return (
    <div className="rounded-2xl border border-slate-700/80 bg-slate-900/80 p-4 backdrop-blur-sm space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider">{widget.label}</h4>
          <span className="text-[10px] font-semibold text-amber-400 uppercase">{diceType}</span>
        </div>
        <button
          type="button"
          disabled={readOnly || rolling}
          onClick={handleRoll}
          className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 active:scale-95 disabled:opacity-40 transition-all shadow-md shadow-amber-500/20"
        >
          {rolling ? 'Házím...' : '🎲 Hodit'}
        </button>
      </div>

      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl border text-xl font-black ${
              rolling
                ? 'animate-spin border-amber-500 bg-amber-500/20 text-amber-400'
                : value.lastRoll !== null
                ? 'border-amber-500/50 bg-amber-500/10 text-amber-400 shadow-md shadow-amber-500/10'
                : 'border-slate-800 bg-slate-800 text-slate-500'
            }`}
          >
            {value.lastRoll !== null ? value.lastRoll : '-'}
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Výsledek hodu</p>
            <p className="text-xs font-bold text-white">
              {value.lastRoll !== null ? `Číslo ${value.lastRoll}` : 'Zatím nehozeno'}
            </p>
          </div>
        </div>

        {value.history && value.history.length > 1 && (
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-slate-500 mr-1">Historie:</span>
            {value.history.slice(1, 4).map((h, i) => (
              <span
                key={i}
                className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-800 text-[10px] font-bold text-slate-400"
              >
                {h}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/* ========================================================================= */
/* Timer Widget View                                                         */
/* ========================================================================= */

function TimerWidgetView({
  widget,
  value,
  onChange,
  readOnly,
}: {
  widget: TimerWidget
  value: { remainingSeconds: number; isRunning: boolean }
  onChange: (val: any) => void
  readOnly: boolean
}) {
  const duration = widget.durationSeconds || 60
  const isRunning = Boolean(value.isRunning)
  const remaining = value.remainingSeconds !== undefined ? value.remainingSeconds : duration

  useEffect(() => {
    if (!isRunning || remaining <= 0) return

    const timer = setInterval(() => {
      onChange({
        ...value,
        remainingSeconds: Math.max(0, remaining - 1),
        isRunning: remaining - 1 > 0,
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [isRunning, remaining, onChange, value])

  const toggleRun = () => {
    if (readOnly) return
    onChange({
      ...value,
      isRunning: !isRunning,
      remainingSeconds: remaining === 0 ? duration : remaining,
    })
  }

  const resetTimer = () => {
    if (readOnly) return
    onChange({
      ...value,
      isRunning: false,
      remainingSeconds: duration,
    })
  }

  const mins = Math.floor(remaining / 60)
  const secs = remaining % 60
  const timeFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`

  return (
    <div className="rounded-2xl border border-slate-700/80 bg-slate-900/80 p-4 backdrop-blur-sm space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider">{widget.label}</h4>
          {widget.description && (
            <p className="text-[11px] text-slate-400 leading-tight">{widget.description}</p>
          )}
        </div>
        <span
          className={`flex h-2.5 w-2.5 rounded-full ${
            isRunning ? 'bg-emerald-400 animate-ping' : 'bg-slate-600'
          }`}
        />
      </div>

      <div className="flex items-center justify-between pt-1">
        <span
          className={`text-3xl font-mono font-black ${
            remaining <= 10 && remaining > 0 && isRunning
              ? 'text-red-400 animate-pulse'
              : 'text-white'
          }`}
        >
          {timeFormatted}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={readOnly}
            onClick={resetTimer}
            className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition-colors"
          >
            Reset
          </button>
          <button
            type="button"
            disabled={readOnly}
            onClick={toggleRun}
            className={`rounded-xl px-4 py-1.5 text-xs font-bold transition-all shadow-md active:scale-95 ${
              isRunning
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30'
                : 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-emerald-600/20'
            }`}
          >
            {isRunning ? 'Pozastavit' : 'Spustit'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ========================================================================= */
/* Automatic Round Tracker View (Auto-advancing on round completion)          */
/* ========================================================================= */

function AutomaticRoundTrackerView({
  widget,
  currentRound,
  onChange,
  readOnly,
}: {
  widget: TrackWidget
  currentRound: number
  onChange: (val: number) => void
  readOnly: boolean
}) {
  const min = widget.min ?? 1
  const max = widget.max ?? 10
  const rounds = Array.from({ length: max - min + 1 }, (_, i) => min + i)

  return (
    <div className="rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4 sm:p-5 backdrop-blur-sm space-y-3.5 sm:col-span-2 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 font-bold text-base shadow-sm">
            🎯
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">{widget.label}</h4>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Automatický postup
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-tight mt-0.5">
              {widget.description || 'Herní kolo se posune automaticky, jakmile odehrají všichni hráči u stolu.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-baseline gap-1.5 rounded-xl bg-slate-800/90 px-3.5 py-1.5 border border-slate-700/80 shadow-inner">
            <span className="text-[11px] text-slate-400 font-medium">Aktuální:</span>
            <span className="text-base font-black text-amber-400 font-mono">
              {currentRound}. kolo
            </span>
          </div>

          {!readOnly && (
            <div
              className="flex items-center gap-1 bg-slate-800/70 rounded-xl p-0.5 border border-slate-700/60"
              title="Ruční úprava kola v případě potřeby"
            >
              <button
                type="button"
                disabled={currentRound <= min}
                onClick={() => onChange(Math.max(min, currentRound - 1))}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/80 disabled:opacity-30 disabled:hover:bg-transparent transition-all text-xs font-bold"
                title="Předchozí kolo"
              >
                -
              </button>
              <button
                type="button"
                disabled={currentRound >= max}
                onClick={() => onChange(Math.min(max, currentRound + 1))}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/80 disabled:opacity-30 disabled:hover:bg-transparent transition-all text-xs font-bold"
                title="Další kolo"
              >
                +
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Visual Round Stepper */}
      <div className="pt-1">
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
          {rounds.map((r) => {
            const isCurrent = r === currentRound
            const isCompleted = r < currentRound
            return (
              <button
                key={r}
                type="button"
                disabled={readOnly}
                onClick={() => onChange(r)}
                className={`relative flex flex-col items-center justify-center py-2.5 px-1 rounded-xl border text-center transition-all cursor-pointer ${
                  isCurrent
                    ? 'border-amber-400 bg-gradient-to-b from-amber-500/25 via-slate-900 to-slate-900 text-amber-300 font-black shadow-lg shadow-amber-500/20 ring-1 ring-amber-400 scale-[1.04]'
                    : isCompleted
                    ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-400 font-semibold hover:border-emerald-500/50'
                    : 'border-slate-800 bg-slate-900/50 text-slate-500 hover:border-slate-700 hover:text-slate-400'
                }`}
                title={`Kolo ${r}${isCurrent ? ' (právě probíhá)' : isCompleted ? ' (odehráno)' : ''}`}
              >
                <span className="text-[9px] uppercase tracking-wider text-slate-400/80 leading-none mb-0.5">
                  {isCompleted ? '✓' : 'Kolo'}
                </span>
                <span className="text-sm font-mono font-bold leading-tight">
                  {r}
                </span>
                {isCurrent && (
                  <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500" />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/* ========================================================================= */
/* Track Widget View                                                         */
/* ========================================================================= */

function TrackWidgetView({
  widget,
  value,
  onChange,
  readOnly,
}: {
  widget: TrackWidget
  value: number
  onChange: (val: number) => void
  readOnly: boolean
}) {
  const min = widget.min ?? 0
  const max = widget.max ?? 10
  const step = widget.step ?? 1

  const currentMilestone = widget.milestones?.find((m) => m.value === value)
  const isDiscreteButtons = Boolean(widget.milestones && widget.milestones.length > 0 && widget.milestones.length <= 6)

  return (
    <div className="rounded-2xl border border-slate-700/80 bg-slate-900/80 p-4 backdrop-blur-sm space-y-3 sm:col-span-2">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider">{widget.label}</h4>
          {widget.description && (
            <p className="text-[11px] text-slate-400 leading-tight">{widget.description}</p>
          )}
        </div>
        <div className="flex items-baseline gap-1 rounded-xl bg-slate-800 px-3 py-1 border border-slate-700">
          <span className="text-sm font-black text-amber-400">
            {currentMilestone ? currentMilestone.label : value}
          </span>
          {widget.unit && !currentMilestone && <span className="text-[10px] text-slate-400">{widget.unit}</span>}
        </div>
      </div>

      <div className="pt-1">
        {isDiscreteButtons ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {widget.milestones!.map((m) => {
              const isSelected = value === m.value
              return (
                <button
                  key={m.value}
                  type="button"
                  disabled={readOnly}
                  onClick={() => onChange(m.value)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-3 text-xs font-bold transition-all ${
                    isSelected
                      ? 'bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/20 scale-[1.02]'
                      : 'bg-slate-800/80 text-slate-300 border border-slate-700/80 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  <span>{m.label}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="space-y-2">
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={value}
              disabled={readOnly}
              onChange={(e) => onChange(Number(e.target.value))}
              className="w-full h-2 rounded-lg bg-slate-800 accent-amber-500 cursor-pointer disabled:opacity-40"
            />
            {widget.milestones && widget.milestones.length > 0 && (
              <div className="flex items-center justify-between text-[10px] text-slate-400 px-1 pt-1">
                {widget.milestones.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    disabled={readOnly}
                    onClick={() => onChange(m.value)}
                    className={`font-semibold hover:text-amber-400 transition-colors ${
                      value === m.value ? 'text-amber-400 font-bold underline' : ''
                    }`}
                  >
                    {m.label} ({m.value})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/* ========================================================================= */
/* Score Table Widget View                                                   */
/* ========================================================================= */

function ScoreTableWidgetView({
  widget,
  state,
  onChange,
  participants,
  readOnly,
}: {
  widget: ScoreTableWidget
  state: Record<string, Record<string, number>>
  onChange: (val: any) => void
  participants: Array<{ id: string; username: string }>
  readOnly: boolean
}) {
  const columns = widget.columns || [
    { id: 'vp', label: 'Body ze hry' },
    { id: 'bonus', label: 'Bonusy' },
  ]

  const players =
    participants.length > 0
      ? participants
      : [
          { id: 'player_1', username: 'Hráč 1' },
          { id: 'player_2', username: 'Hráč 2' },
        ]

  const handleScoreChange = (playerId: string, colId: string, val: number) => {
    if (readOnly) return
    const currentP = { ...(state[playerId] ?? {}) }
    currentP[colId] = isNaN(val) ? 0 : val
    onChange({
      ...state,
      [playerId]: currentP,
    })
  }

  return (
    <div className="rounded-2xl border border-slate-700/80 bg-slate-900/80 p-4 backdrop-blur-sm space-y-3 sm:col-span-2">
      <h4 className="text-xs font-bold text-white uppercase tracking-wider">{widget.label}</h4>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2 pr-4 font-semibold">Hráč</th>
              {columns.map((col) => (
                <th key={col.id} className="py-2 px-2 font-semibold">
                  {col.label}
                </th>
              ))}
              <th className="py-2 pl-4 text-right font-bold text-amber-400">Celkem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {players.map((p) => {
              const pScores = state[p.id] ?? {}
              const total = columns.reduce((acc, col) => acc + (Number(pScores[col.id]) || 0), 0)

              return (
                <tr key={p.id}>
                  <td className="py-2.5 pr-4 font-semibold text-white whitespace-nowrap">
                    {p.username}
                  </td>
                  {columns.map((col) => (
                    <td key={col.id} className="py-2.5 px-2">
                      <input
                        type="number"
                        disabled={readOnly}
                        value={pScores[col.id] ?? ''}
                        onChange={(e) => handleScoreChange(p.id, col.id, parseInt(e.target.value, 10))}
                        placeholder="0"
                        className="h-8 w-16 rounded-lg border border-slate-700 bg-slate-800 px-2 text-center text-xs font-semibold text-white focus:border-amber-500 focus:outline-none"
                      />
                    </td>
                  ))}
                  <td className="py-2.5 pl-4 text-right font-black text-amber-400 text-sm whitespace-nowrap">
                    {total}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ========================================================================= */
/* Rule Note Widget View                                                     */
/* ========================================================================= */

function RuleNoteWidgetView({ widget }: { widget: RuleNoteWidget }) {
  return (
    <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4 backdrop-blur-sm space-y-1.5 sm:col-span-2">
      <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold uppercase tracking-wider">
        <span>💡</span>
        <span>{widget.label}</span>
      </div>
      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
        {widget.content}
      </p>
    </div>
  )
}
