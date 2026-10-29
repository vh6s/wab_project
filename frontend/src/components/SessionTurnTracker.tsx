import { useState, useEffect, useCallback } from 'react'
import { api, ApiError } from '../lib/api'
import type { SessionTurnResponse } from '../types/api'

interface SessionTurnTrackerProps {
  sessionId: string
  isHost: boolean
  isParticipant: boolean
}

export function SessionTurnTracker({ sessionId, isHost, isParticipant }: SessionTurnTrackerProps) {
  const [turnData, setTurnData] = useState<SessionTurnResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [advancing, setAdvancing] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)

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

    // Poll turn state every 3 seconds to keep sync
    const interval = setInterval(() => {
      fetchTurn()
    }, 3000)

    return () => clearInterval(interval)
  }, [fetchTurn])

  // Turn timer ticker
  useEffect(() => {
    if (!turnData?.turn?.turnStartedAt) return

    const startedTime = new Date(turnData.turn.turnStartedAt).getTime()

    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((Date.now() - startedTime) / 1000))
      setElapsedSeconds(diff)
    }

    updateTimer()
    const timerInterval = setInterval(updateTimer, 1000)
    return () => clearInterval(timerInterval)
  }, [turnData?.turn?.turnStartedAt])

  // Advance turn to next player
  const handleNextTurn = async () => {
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

  // Host override: Set turn directly to a specific player
  const handleSelectPlayerTurn = async (targetUserId: string) => {
    if (!isHost || advancing) return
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

  if (loading && !turnData) {
    return (
      <div className="h-32 rounded-3xl border border-slate-800 bg-slate-900/60 p-6 animate-pulse" />
    )
  }

  if (!turnData || !turnData.turn) {
    return null
  }

  const { turn, isMyTurn, canPassTurn } = turnData
  const minutes = Math.floor(elapsedSeconds / 60)
  const seconds = elapsedSeconds % 60
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  return (
    <div
      className={`rounded-3xl border p-6 backdrop-blur-sm transition-all duration-300 ${
        isMyTurn
          ? 'border-amber-500/60 bg-gradient-to-tr from-slate-900/90 via-amber-950/20 to-slate-900/90 shadow-xl shadow-amber-500/10 ring-1 ring-amber-500/30'
          : 'border-slate-800 bg-slate-900/60'
      }`}
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-3 w-3 rounded-full bg-amber-400 animate-ping" />
          <div className="flex flex-col">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Správa herních tahů
            </span>
            <span className="text-xs text-slate-400">
              Kolo č. <strong className="text-white">{turn.roundNumber}</strong>
            </span>
          </div>
        </div>

        {/* Turn Timer */}
        <div className="flex items-center gap-2 rounded-xl bg-slate-800/80 px-3 py-1.5 border border-slate-700/80 text-xs font-mono font-semibold text-slate-200">
          <span className="text-[11px] text-slate-400">Čas tahu:</span>
          <span className="text-amber-400 font-bold">{formattedTime}</span>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          ⚠️ {error}
        </div>
      )}

      {/* Active Player Hero Banner */}
      <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          {isMyTurn ? (
            <div className="flex items-center gap-2">
              <span className="text-xl sm:text-2xl font-black text-amber-400">
                🎯 Jste na tahu!
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-400">Na tahu je:</span>
              <span className="text-lg sm:text-xl font-black text-white">
                {turn.currentUsername}
              </span>
            </div>
          )}
          <p className="text-xs text-slate-400">
            {isMyTurn
              ? 'Proveďte svou herní akci a po dokončení předejte tah dalšímu hráči.'
              : 'Vyčkejte, než protihráč dokončí svůj tah.'}
          </p>
        </div>

        {/* Action Button: Next Turn */}
        {canPassTurn && (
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

      {/* Turn Order Visual Sequence */}
      <div className="mt-6 border-t border-slate-800/80 pt-4 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>Pořadí hráčů v kole:</span>
          {isHost && <span className="text-slate-500">(Jako hostitel můžete kliknout na hráče pro předání tahu)</span>}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {turn.turnOrder.map((player, idx) => {
            const isActive = player.userId === turn.currentUserId
            return (
              <div
                key={player.userId}
                onClick={() => isHost && !isActive && handleSelectPlayerTurn(player.userId)}
                className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-all ${
                  isActive
                    ? 'border-amber-400 bg-amber-500/20 text-white shadow-md shadow-amber-500/10 ring-1 ring-amber-400/40'
                    : 'border-slate-800 bg-slate-800/40 text-slate-400 hover:border-slate-700'
                } ${isHost && !isActive ? 'cursor-pointer hover:bg-slate-800' : ''}`}
                title={isHost && !isActive ? 'Kliknutím předáte tah tomuto hráči' : undefined}
              >
                <span className={`text-[10px] font-bold ${isActive ? 'text-amber-400' : 'text-slate-500'}`}>
                  {idx + 1}.
                </span>
                <span className={isActive ? 'font-bold text-white' : ''}>
                  {player.username}
                </span>
                {isActive && (
                  <span className="flex h-2 w-2 rounded-full bg-amber-400" />
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

