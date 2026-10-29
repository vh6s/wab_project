import { useState, useEffect, useCallback, type FormEvent } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { SwordsIcon, DiceIcon, PlusCircleIcon } from '../components/icons'
import { SessionVideoCall } from '../components/SessionVideoCall'
import { SessionTurnTracker } from '../components/SessionTurnTracker'
import { PluginRenderer } from '../components/plugins/PluginRenderer'
import { api, ApiError } from '../lib/api'
import type { GameSession, SessionMessage } from '../types/api'

export const Route = createFileRoute('/sessions/$sessionId')({
  component: SessionRoomPage,
})

function SessionRoomPage() {
  const { sessionId } = Route.useParams()
  const { user, isAuthenticated } = useAuth()
  const navigate = useNavigate()

  const [session, setSession] = useState<GameSession | null>(null)
  const [messages, setMessages] = useState<SessionMessage[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [showFinishModal, setShowFinishModal] = useState(false)
  const [participantScores, setParticipantScores] = useState<Record<string, { score: number; isWinner: boolean }>>({})

  // 1. Fetch Session details
  const fetchSession = useCallback(async () => {
    try {
      const res = await api.get<{ session: GameSession }>(`/sessions/${sessionId}`)
      setSession(res.session)
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('Nepodařilo se načíst detail herního sezení.')
      }
    } finally {
      setLoading(false)
    }
  }, [sessionId])

  // 2. Fetch Chat messages
  const fetchMessages = useCallback(async () => {
    try {
      const res = await api.get<{ messages: SessionMessage[] }>(`/sessions/${sessionId}/messages`)
      setMessages(res.messages || [])
    } catch {
      // Chat messages might require participant status or be empty
    }
  }, [sessionId])

  useEffect(() => {
    fetchSession()
    fetchMessages()

    // Poll messages every 5 seconds for basic chat freshness
    const interval = setInterval(() => {
      fetchMessages()
    }, 5000)

    return () => clearInterval(interval)
  }, [fetchSession, fetchMessages])

  // Synchronize initial participant scores when session changes
  useEffect(() => {
    if (session?.participants) {
      const initial: Record<string, { score: number; isWinner: boolean }> = {}
      for (const p of session.participants) {
        initial[p.userId] = {
          score: p.score ?? 0,
          isWinner: Boolean(p.isWinner),
        }
      }
      setParticipantScores(initial)
    }
  }, [session?.participants])

  // Check user role in this session
  const isHost = session?.hostId === user?.id
  const isParticipant = session?.participants?.some((p) => p.userId === user?.id)
  const freeSlots = session ? Math.max(0, session.maxPlayers - (session.participants?.length || 0)) : 0

  // Action: Toggle Pause (Host only)
  const handleTogglePause = async () => {
    setActionError(null)
    setActionLoading(true)
    try {
      const nextPaused = !session?.gameState?.isPaused
      await api.patch(`/sessions/${sessionId}/state`, {
        gameState: { isPaused: nextPaused },
      })
      await fetchSession()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setActionError(err.message)
      } else {
        setActionError('Nepodařilo se změnit stav pozastavení.')
      }
    } finally {
      setActionLoading(false)
    }
  }

  // Action: Synchronize interactive Plugin state changes
  const handlePluginStateChange = async (newPluginState: Record<string, any>) => {
    if (!session) return

    setSession((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        gameState: {
          ...(prev.gameState ?? {}),
          ...newPluginState,
        },
      }
    })

    try {
      await api.patch(`/sessions/${sessionId}/state`, {
        gameState: newPluginState,
      })
    } catch (err) {
      console.error('Failed to sync plugin state:', err)
    }
  }

  // Action: Finish game with scores and winner results
  const handleFinishGame = async (e?: FormEvent) => {
    if (e) e.preventDefault()
    setActionError(null)
    setActionLoading(true)
    try {
      const results = session?.participants?.map((p) => ({
        userId: p.userId,
        score: participantScores[p.userId]?.score ?? 0,
        isWinner: Boolean(participantScores[p.userId]?.isWinner),
      })) || []

      await api.post(`/sessions/${sessionId}/finish`, { results })
      setShowFinishModal(false)
      await fetchSession()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setActionError(err.message)
      } else {
        setActionError('Nepodařilo se dokončit sezení a uložit výsledky.')
      }
    } finally {
      setActionLoading(false)
    }
  }

  // Action: Join Session
  const handleJoin = async () => {
    setActionError(null)
    setActionLoading(true)
    try {
      await api.post(`/sessions/${sessionId}/join`)
      await fetchSession()
      await fetchMessages()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setActionError(err.message)
      } else {
        setActionError('Nepodařilo se připojit k sezení.')
      }
    } finally {
      setActionLoading(false)
    }
  }

  // Action: Leave Session
  const handleLeave = async () => {
    setActionError(null)
    setActionLoading(true)
    try {
      await api.post(`/sessions/${sessionId}/leave`)
      await fetchSession()
      await fetchMessages()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setActionError(err.message)
      } else {
        setActionError('Nepodařilo se opustit sezení.')
      }
    } finally {
      setActionLoading(false)
    }
  }

  // Action: Update Session Status (Host only)
  const handleStatusChange = async (newStatus: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED') => {
    setActionError(null)
    setActionLoading(true)
    try {
      if (newStatus === 'CANCELLED') {
        await api.delete(`/sessions/${sessionId}`)
        navigate({ to: '/sessions' })
        return
      }
      await api.patch(`/sessions/${sessionId}/status`, { status: newStatus })
      await fetchSession()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setActionError(err.message)
      } else {
        setActionError('Nepodařilo se změnit stav sezení.')
      }
    } finally {
      setActionLoading(false)
    }
  }

  // Action: Send Message
  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault()
    if (!newMessage.trim()) return

    try {
      await api.post(`/sessions/${sessionId}/messages`, { content: newMessage.trim() })
      setNewMessage('')
      await fetchMessages()
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setActionError(err.message)
      }
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-8 w-48 bg-slate-800 rounded animate-pulse mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 h-96 bg-slate-900/60 rounded-3xl border border-slate-800 animate-pulse" />
          <div className="h-96 bg-slate-900/60 rounded-3xl border border-slate-800 animate-pulse" />
        </div>
      </div>
    )
  }

  if (error || !session) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <SwordsIcon className="mx-auto h-16 w-16 text-slate-600" />
        <h1 className="text-2xl font-bold text-white">Sezení nebylo nalezeno</h1>
        <p className="text-sm text-slate-400">{error || 'Požadované herní sezení neexistuje nebo bylo zrušeno.'}</p>
        <Link
          to="/sessions"
          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
        >
          ← Zpět na přehled sezení
        </Link>
      </div>
    )
  }

  const formattedStartTime = new Date(session.startTime).toLocaleString('cs-CZ', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Breadcrumb & Navigation */}
      <div className="flex items-center justify-between">
        <Link
          to="/sessions"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-amber-400 transition-colors"
        >
          <span>← Zpět do lobby</span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">Kód stolu:</span>
          <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-mono font-bold text-amber-400 border border-slate-700">
            {session.inviteCode}
          </span>
        </div>
      </div>

      {actionError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-300">
          ⚠️ {actionError}
        </div>
      )}

      {/* Main Grid: Details on Left, Chat on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column (2 Cols) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Header Card */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-8 backdrop-blur-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300 border border-slate-700">
                  {session.game?.title || 'Desková hra'}
                </span>
                <span className={`rounded-full px-3 py-1 text-xs font-bold border ${
                  session.status === 'OPEN'
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                    : session.status === 'IN_PROGRESS'
                    ? session.gameState?.isPaused
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse'
                      : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                    : session.status === 'COMPLETED'
                    ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}>
                  {session.status === 'OPEN'
                    ? 'Otevřený stůl'
                    : session.status === 'IN_PROGRESS'
                    ? session.gameState?.isPaused
                      ? '⏸ Hra pozastavena'
                      : 'Právě se hraje'
                    : session.status === 'COMPLETED'
                    ? '✓ Odehráno'
                    : session.status}
                </span>
              </div>

              <span className="text-xs text-slate-400">
                Úroveň: <strong>{session.experienceLevel}</strong>
              </span>
            </div>

            <div>
              <h1 className="text-2xl sm:text-4xl font-black text-white">{session.title}</h1>
              {session.description && (
                <p className="mt-3 text-sm text-slate-300 leading-relaxed">{session.description}</p>
              )}
            </div>

            {/* Quick Specs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-800 pt-6">
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/80 p-4">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Datum a čas</span>
                <p className="mt-1 text-sm font-bold text-white capitalize">{formattedStartTime}</p>
              </div>

              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/80 p-4">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Místo setkání</span>
                <p className="mt-1 text-sm font-bold text-white">
                  {session.locationType === 'ONLINE' ? '🌐 Online' : `📍 ${session.location || 'Osobní sraz'}`}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/80 p-4">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Kapacita stolu</span>
                <p className="mt-1 text-sm font-bold text-emerald-400">
                  {session.participants?.length || 1} / {session.maxPlayers} hráčů
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Turn Tracker (Who is on turn?) */}
          {isParticipant && session.status !== 'COMPLETED' && (
            <SessionTurnTracker
              sessionId={sessionId}
              isHost={isHost}
              isParticipant={isParticipant}
              isPaused={Boolean(session.gameState?.isPaused)}
              onTogglePause={handleTogglePause}
            />
          )}

          {/* Interactive Game Plugin / Custom Board Layout */}
          {session.plugin?.uiSchema && (
            <div className="rounded-3xl border border-amber-500/30 bg-slate-900/80 p-6 sm:p-8 backdrop-blur-sm shadow-xl space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/10 text-xl text-amber-400 border border-amber-500/20">
                    🧩
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                      {session.plugin.name}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Digitální herní asistent pro {session.game.title} (v{session.plugin.version})
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400 border border-emerald-500/20">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Multiplayer synchronizace
                  </span>
                </div>
              </div>

              <PluginRenderer
                schema={session.plugin.uiSchema}
                state={session.gameState?.pluginState ?? session.gameState ?? {}}
                onStateChange={handlePluginStateChange}
                readOnly={!isParticipant || session.status === 'COMPLETED'}
                currentUserId={user?.id}
                participants={session.participants
                  .filter((p) => p.status === 'JOINED')
                  .map((p) => ({
                    id: p.userId,
                    username: p.user.username,
                    avatarUrl: p.user.avatarUrl,
                  }))}
              />
            </div>
          )}

          {/* Completed Session Results / Podium */}
          {session.status === 'COMPLETED' && (
            <div className="rounded-3xl border border-indigo-500/30 bg-gradient-to-tr from-slate-900/90 via-indigo-950/20 to-slate-900/90 p-8 backdrop-blur-sm space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">🏆</span>
                  <div>
                    <h2 className="text-xl font-black text-white">Výsledky odehrané hry</h2>
                    <p className="text-xs text-slate-400">Oficiální pořadí a skóre zapsané hostitelem sezení</p>
                  </div>
                </div>
                <span className="rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-bold text-indigo-300 border border-indigo-500/40">
                  Partie ukončena
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {[...(session.participants || [])]
                  .sort((a, b) => (b.isWinner ? 1 : 0) - (a.isWinner ? 1 : 0) || ((b.score ?? 0) - (a.score ?? 0)))
                  .map((p, index) => (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between rounded-2xl border p-4 ${
                        p.isWinner
                          ? 'border-amber-500/50 bg-amber-500/10 shadow-lg shadow-amber-500/10 ring-1 ring-amber-500/30'
                          : 'border-slate-800 bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl text-base font-black ${
                            p.isWinner
                              ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                              : index === 1
                              ? 'bg-slate-700 text-slate-200'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {p.isWinner ? '👑' : `#${index + 1}`}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white flex items-center gap-2">
                            <span>{p.user?.username}</span>
                            {p.isWinner && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-400 border border-amber-500/30">
                                VÍTĚZ
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-400 capitalize">{p.role.toLowerCase()}</p>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-lg font-black text-white">{p.score ?? 0}</span>
                        <span className="text-xs text-slate-400 ml-1">bodů</span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Live Video Call & Screen Sharing Component */}
          {isParticipant && (
            <SessionVideoCall sessionId={sessionId} isParticipant={isParticipant} />
          )}

          {/* Participants Card */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-8 backdrop-blur-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Přihlášení hráči</h2>
              <span className="text-xs text-slate-400">
                {freeSlots > 0 ? `Zbývá ${freeSlots} volných míst` : 'Stůl je plně obsazen'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {session.participants?.map((p) => {
                const isHostParticipant = p.role === 'HOST'
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-800/40 p-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-700 text-xs font-bold text-white">
                        {p.user?.username?.charAt(0).toUpperCase() || 'H'}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span>{p.user?.username}</span>
                          {isHostParticipant && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-400 border border-amber-500/30">
                              HOST
                            </span>
                          )}
                        </p>
                        <p className="text-[10px] text-slate-400 capitalize">{p.role.toLowerCase()}</p>
                      </div>
                    </div>

                    <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded">
                      Připojen
                    </span>
                  </div>
                )
              })}

              {/* Free Slots */}
              {Array.from({ length: freeSlots }).map((_, i) => (
                <div
                  key={`free-${i}`}
                  className="flex items-center justify-center rounded-xl border border-dashed border-slate-800 p-3.5 text-xs text-slate-500 font-medium"
                >
                  + Volné místo pro hráče
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column (Sidebar & Chat) */}
        <div className="space-y-6">
          {/* Action Box */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Možnosti stolu</h3>

            {!isAuthenticated ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-400">Pro připojení ke stolu se musíte přihlásit.</p>
                <Link
                  to="/login"
                  className="block text-center rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  Přihlásit se
                </Link>
              </div>
            ) : isHost ? (
              <div className="space-y-2">
                <p className="text-xs text-amber-400 font-semibold">Jste hostitelem tohoto stolu</p>

                {session.status === 'OPEN' && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleStatusChange('IN_PROGRESS')}
                    className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition-colors"
                  >
                    ▶ Zahájit hru
                  </button>
                )}

                {session.status === 'IN_PROGRESS' && (
                  <>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={handleTogglePause}
                      className={`w-full rounded-xl py-2.5 text-xs font-bold transition-all shadow-md ${
                        session.gameState?.isPaused
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-amber-500/20 ring-1 ring-amber-400'
                          : 'border border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                      }`}
                    >
                      {session.gameState?.isPaused ? '▶ Pokračovat ve hře' : '⏸ Pozastavit hru'}
                    </button>

                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => setShowFinishModal(true)}
                      className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white hover:bg-indigo-500 transition-colors shadow-md shadow-indigo-600/20"
                    >
                      ✓ Dokončit sezení a zapsat skóre
                    </button>

                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleStatusChange('OPEN')}
                      className="w-full rounded-xl border border-slate-700 bg-slate-800 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
                    >
                      ↺ Vrátit do stavu otevřeno
                    </button>
                  </>
                )}

                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleStatusChange('CANCELLED')}
                  className="w-full rounded-xl border border-red-500/30 bg-red-500/10 py-2.5 text-xs font-bold text-red-400 hover:bg-red-500/20 transition-colors"
                >
                  Zrušit stůl
                </button>
              </div>
            ) : isParticipant ? (
              <div className="space-y-2">
                <p className="text-xs text-emerald-400 font-semibold">Jste účastníkem tohoto sezení</p>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleLeave}
                  className="w-full rounded-xl border border-red-500/30 bg-red-500/10 py-2.5 text-xs font-bold text-red-400 hover:bg-red-500/20 transition-colors"
                >
                  Opustit stůl
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {session.status === 'COMPLETED' || session.status === 'CANCELLED' ? (
                  <p className="text-xs text-slate-400">Toto sezení již bylo ukončeno.</p>
                ) : freeSlots === 0 ? (
                  <button
                    type="button"
                    disabled
                    className="w-full rounded-xl bg-slate-800 py-3 text-xs font-bold text-slate-500 opacity-60 cursor-not-allowed"
                  >
                    Stůl je plně obsazen ({session.maxPlayers}/{session.maxPlayers})
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={handleJoin}
                    className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-3 text-xs font-bold text-slate-950 hover:from-amber-400 hover:to-amber-500 shadow-lg shadow-amber-500/20 active:scale-95 transition-all"
                  >
                    {actionLoading ? 'Připojuji...' : 'Připojit se ke stolu'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* In-Session Chat Room */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm space-y-4 flex flex-col h-[480px]">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white">Chat stolu</h3>
              <span className="text-[10px] text-slate-400">{messages.length} zpráv</span>
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
              {messages.length === 0 ? (
                <div className="flex h-full items-center justify-center text-center text-slate-500">
                  <p>Zatím žádné zprávy. Napište spoluhráčům první pozdrav!</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.sender?.id === user?.id
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-center gap-1.5 mb-1 text-[10px] text-slate-400">
                        <span className="font-semibold text-slate-300">{msg.sender?.username}</span>
                        <span>•</span>
                        <span>{new Date(msg.createdAt).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <div
                        className={`rounded-2xl px-3.5 py-2 max-w-[85%] leading-relaxed ${
                          isMine
                            ? 'bg-amber-500 text-slate-950 font-medium rounded-tr-sm'
                            : 'bg-slate-800 text-slate-200 rounded-tl-sm'
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  )
                })
              )}
            </div>

            {/* Chat Input */}
            {isParticipant ? (
              <form onSubmit={handleSendMessage} className="border-t border-slate-800 pt-3 flex gap-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Napište zprávu..."
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs text-white placeholder-slate-400 focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                >
                  Odeslat
                </button>
              </form>
            ) : (
              <div className="border-t border-slate-800 pt-3 text-center text-[11px] text-slate-500">
                Pro psaní do chatu musíte být účastníkem stolu.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal: Record Match Results & Finish Game */}
      {showFinishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-8 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">🏆</span>
                <div>
                  <h3 className="text-lg font-bold text-white">Zadání výsledků a ukončení hry</h3>
                  <p className="text-xs text-slate-400">Zapište skóre hráčů a označte vítěze partie</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFinishModal(false)}
                className="text-slate-400 hover:text-white text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleFinishGame} className="space-y-4">
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {session.participants?.map((p) => {
                  const currentScore = participantScores[p.userId]?.score ?? 0
                  const isWinner = Boolean(participantScores[p.userId]?.isWinner)

                  return (
                    <div
                      key={p.userId}
                      className={`flex items-center justify-between gap-4 rounded-xl border p-3.5 transition-colors ${
                        isWinner ? 'border-amber-500/50 bg-amber-500/10' : 'border-slate-800 bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-700 text-xs font-bold text-white">
                          {p.user?.username?.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white">{p.user?.username}</p>
                          <label className="flex items-center gap-1.5 mt-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isWinner}
                              onChange={(e) => {
                                const checked = e.target.checked
                                setParticipantScores((prev) => ({
                                  ...prev,
                                  [p.userId]: {
                                    score: prev[p.userId]?.score ?? 0,
                                    isWinner: checked,
                                  },
                                }))
                              }}
                              className="rounded border-slate-700 text-amber-500 focus:ring-amber-500"
                            />
                            <span className="text-[11px] font-semibold text-amber-400">Označit jako vítěze</span>
                          </label>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400 font-medium">Body:</span>
                        <input
                          type="number"
                          value={currentScore}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10) || 0
                            setParticipantScores((prev) => ({
                              ...prev,
                              [p.userId]: {
                                isWinner: Boolean(prev[p.userId]?.isWinner),
                                score: val,
                              },
                            }))
                          }}
                          className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-right text-xs font-bold text-white focus:border-amber-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-slate-800">
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex-1 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-2.5 text-xs font-bold text-slate-950 hover:from-amber-400 hover:to-amber-500 shadow-lg shadow-amber-500/20 transition-all"
                >
                  {actionLoading ? 'Ukládám...' : 'Uložit výsledky a dokončit'}
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleStatusChange('COMPLETED')}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition-colors"
                >
                  Dokončit bez výsledků
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

