import { useState, useEffect, useCallback, useRef } from 'react'
import { api, ApiError } from '../lib/api'
import type { SessionTurnResponse, SessionTurnState } from '../types/api'

interface SessionTurnTrackerProps {
  sessionId: string
  currentUserId?: string
  isHost: boolean
  isParticipant: boolean
  isPaused?: boolean
  externalTurn?: SessionTurnState
  onTogglePause?: () => void
}

export function SessionTurnTracker({
  sessionId,
  currentUserId,
  isHost,
  isParticipant: _isParticipant,
  isPaused: propIsPaused,
  externalTurn,
  onTogglePause,
}: SessionTurnTrackerProps) {
  const [turnData, setTurnData] = useState<SessionTurnResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [advancing, setAdvancing] = useState(false)
  const [pauseLoading, setPauseLoading] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const frozenElapsedRef = useRef(0)

  // Combined pause state from prop or fetched turnData
  const isPaused = Boolean(propIsPaused !== undefined ? propIsPaused : turnData?.isPaused)

  // Fetch turn state
  const fetchTurn = useCallback(async () => {
    try {
      const res = await api.get<SessionTurnResponse>(`/sessions/${sessionId}/turn`)
      setTurnData(res)
      setError(null)
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status !== 401) {
        // Ignore expected non-joined or non-active states quietly
      }
    } finally {
      setLoading(false)
    }
  }, [sessionId])

  useEffect(() => {
    fetchTurn()
  }, [fetchTurn])

  // Sync live updates delivered over Socket.IO without periodic HTTP polling
  useEffect(() => {
    if (!externalTurn) return
    setTurnData((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        turn: externalTurn,
        isMyTurn: currentUserId ? externalTurn.currentUserId === currentUserId : prev.isMyTurn,
        currentRound: externalTurn.roundNumber,
      }
    })
  }, [externalTurn, currentUserId])

  // Turn timer ticker (freezes when isPaused is true)
  useEffect(() => {
    if (!turnData?.turn?.turnStartedAt) return

    if (isPaused) {
      // Keep frozen elapsed time
      return
    }

    const startedTime = new Date(turnData.turn.turnStartedAt).getTime()

    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((Date.now() - startedTime) / 1000))
      setElapsedSeconds(diff)
      frozenElapsedRef.current = diff
    }

    updateTimer()
    const timerInterval = setInterval(updateTimer, 1000)
    return () => clearInterval(timerInterval)
  }, [turnData?.turn?.turnStartedAt, isPaused])

  // Toggle pause handler
  const handleTogglePause = async () => {
    if (!isHost || pauseLoading) return
    if (onTogglePause) {
      onTogglePause()
      return
    }
    setPauseLoading(true)
    setError(null)
    try {
      await api.patch(`/sessions/${sessionId}/state`, {
        gameState: { isPaused: !isPaused },
      })
      await fetchTurn()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('Nepodařilo se změnit stav pozastavení.')
      }
    } finally {
      setPauseLoading(false)
    }
  }

  // Advance turn to next player
  const handleNextTurn = async () => {
    if (isPaused) return
    setAdvancing(true)
    setError(null)
    try {
      await api.post(`/sessions/${sessionId}/turn/next`)
      await fetchTurn()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('Nepodařilo se předat tah.')
      }
    } finally {
      setAdvancing(false)
    }
  }

  // Host override: Reset current turn timer
  const handleResetTimer = async () => {
    if (!isHost || advancing || !turnData?.turn?.currentUserId) return
    setAdvancing(true)
    setError(null)
    try {
      await api.post(`/sessions/${sessionId}/turn/set`, {
        targetUserId: turnData.turn.currentUserId,
      })
      await fetchTurn()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message)
      }
    } finally {
      setAdvancing(false)
    }
  }

  // Host override: Set turn directly to a specific player
  const handleSelectPlayerTurn = async (targetUserId: string) => {
    if (!isHost || advancing || isPaused) return
    setAdvancing(true)
    setError(null)
    try {
      await api.post(`/sessions/${sessionId}/turn/set`, { targetUserId })
      await fetchTurn()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message)
      }
    } finally {
      setAdvancing(false)
    }
  }

  // Host: Start New Round manually
  const handleNextRound = async () => {
    if (!isHost || advancing) return
    setAdvancing(true)
    setError(null)
    try {
      const nextRound = (turnData?.turn?.roundNumber || 1) + 1
      await api.post(`/sessions/${sessionId}/turn/set`, { roundNumber: nextRound })
      await fetchTurn()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message)
      }
    } finally {
      setAdvancing(false)
    }
  }

  if (loading && !turnData) {
    return (
      <div className="h-32 rounded-3xl border border-slate-800 bg-slate-900/60 p-6 animate-pulse" />
    )
  }

  if (!turnData || !turnData.turn) {
    return null
  }

  const { turn, isMyTurn, canPassTurn } = turnData
  const displaySeconds = isPaused ? frozenElapsedRef.current : elapsedSeconds
  const minutes = Math.floor(displaySeconds / 60)
  const seconds = displaySeconds % 60
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  return (
    <div
      className={`rounded-3xl border p-6 backdrop-blur-sm transition-all duration-300 ${
        isPaused
          ? 'border-amber-500/70 bg-gradient-to-tr from-slate-900/90 via-amber-950/30 to-slate-900/90 shadow-2xl ring-1 ring-amber-500/40'
          : isMyTurn
          ? 'border-amber-500/60 bg-gradient-to-tr from-slate-900/90 via-amber-950/20 to-slate-900/90 shadow-xl shadow-amber-500/10 ring-1 ring-amber-500/30'
          : 'border-slate-800 bg-slate-900/60'
      }`}
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-2.5">
          <span className={`flex h-3 w-3 rounded-full ${isPaused ? 'bg-amber-400' : 'bg-emerald-400 animate-ping'}`} />
          <div className="flex flex-col">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Správa herních tahů
            </span>
            <span className="text-xs text-slate-400">
              Kolo č. <strong className="text-white">{turn.roundNumber}</strong>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Pause Status indicator */}
          {isPaused && (
            <span className="rounded-xl bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-300 border border-amber-500/40 animate-pulse">
              ⏸️ Hra pozastavena
            </span>
          )}

          {/* Turn Timer */}
          <div className="flex items-center gap-2 rounded-xl bg-slate-800/80 px-3 py-1.5 border border-slate-700/80 text-xs font-mono font-semibold text-slate-200">
            <span className="text-[11px] text-slate-400">Čas tahu:</span>
            <span className={`font-bold ${isPaused ? 'text-slate-400' : 'text-amber-400'}`}>
              {formattedTime}
            </span>
          </div>

          {/* Host Action Controls */}
          {isHost && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pauseLoading}
                onClick={handleTogglePause}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition-colors shadow-sm ${
                  isPaused
                    ? 'border-amber-400 bg-amber-400 text-slate-950 hover:bg-amber-300'
                    : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
                title={isPaused ? 'Pokračovat ve hře a obnovit časomíru' : 'Dočasně pozastavit hru a časomíru'}
              >
                {pauseLoading ? '...' : isPaused ? '▶ Pokračovat' : '⏸ Pauza'}
              </button>

              <button
                type="button"
                disabled={advancing || isPaused}
                onClick={handleResetTimer}
                className="rounded-xl border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition-colors disabled:opacity-50"
                title="Restartovat časomíru aktuálního tahu na 00:00"
              >
                ↺ Reset času
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          ⚠️ {error}
        </div>
      )}

      {/* Active Player / Paused Hero Banner */}
      <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          {isPaused ? (
            <div>
              <span className="text-xl sm:text-2xl font-black text-amber-400">
                ⏸️ Hra je dočasně pozastavena
              </span>
              <p className="text-xs text-slate-300 mt-0.5">
                Hostitel pozastavil tahy a časomíru (např. pro vysvětlení pravidel či přestávku).
              </p>
            </div>
          ) : isMyTurn ? (
            <div>
              <span className="text-xl sm:text-2xl font-black text-amber-400">
                🎯 Jste na tahu!
              </span>
              <p className="text-xs text-slate-300 mt-0.5">
                Proveďte svou herní akci a po dokončení předejte tah dalšímu hráči.
              </p>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-400">Na tahu je:</span>
                <span className="text-lg sm:text-xl font-black text-white">
                  {turn.currentUsername}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Vyčkejte, než protihráč dokončí svůj tah.
              </p>
            </div>
          )}
        </div>

        {/* Action Button: Next Turn */}
        {!isPaused && canPassTurn && (
          <button
            type="button"
            disabled={advancing}
            onClick={handleNextTurn}
            className={`flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition-all shadow-lg active:scale-95 disabled:opacity-50 ${
              isMyTurn
                ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 hover:from-amber-400 hover:to-amber-500 shadow-amber-500/25 ring-2 ring-amber-400/50'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700'
            }`}
          >
            <span>{isMyTurn ? 'Ukončit tah / Předat dalšímu' : 'Přeskočit / Předat tah'}</span>
            <span>→</span>
          </button>
        )}
      </div>

      {/* Turn Order Sequence */}
      <div className="mt-6 border-t border-slate-800/80 pt-4 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>Pořadí hráčů u stolu:</span>
          {isHost && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleNextRound}
                disabled={advancing}
                className="text-[10px] text-slate-400 hover:text-amber-400 underline"
              >
                + Další kolo
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {turn.turnOrder.map((player, idx) => {
            const isActive = player.userId === turn.currentUserId
            const canSelect = isHost && !isActive && !isPaused
            const baseClass = `flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-all ${
              isActive
                ? 'border-amber-400 bg-amber-500/20 text-white shadow-md shadow-amber-500/10 ring-1 ring-amber-400/40'
                : 'border-slate-800 bg-slate-800/40 text-slate-400 hover:border-slate-700'
            }`

            const innerContent = (
              <>
                <span className={`text-[10px] font-bold ${isActive ? 'text-amber-400' : 'text-slate-500'}`}>
                  {idx + 1}.
                </span>
                <span className={isActive ? 'font-bold text-white' : ''}>
                  {player.username}
                </span>
                {isActive && (
                  <span className={`flex h-2 w-2 rounded-full ${isPaused ? 'bg-slate-400' : 'bg-amber-400'}`} />
                )}
              </>
            )

            return canSelect ? (
              <button
                key={player.userId}
                type="button"
                onClick={() => handleSelectPlayerTurn(player.userId)}
                disabled={advancing}
                className={`${baseClass} cursor-pointer hover:bg-slate-800 disabled:opacity-50`}
                title="Kliknutím předáte tah tomuto hráči"
              >
                {innerContent}
              </button>
            ) : (
              <div key={player.userId} className={baseClass}>
                {innerContent}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
