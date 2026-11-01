import { useState, useEffect, useCallback, useRef, type FormEvent } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { SwordsIcon } from '../components/icons'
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
  const [showPlugin, setShowPlugin] = useState(false)
  const [showVideo, setShowVideo] = useState(false)

  const chatContainerRef = useRef<HTMLDivElement>(null)
  const prevMessagesCount = useRef(0)

  const fetchSession = useCallback(async () => {
    try {
      const res = await api.get<{ session: GameSession }>(`/sessions/${sessionId}`)
      setSession(res.session)
      if (res.session?.plugin?.uiSchema) {
        setShowPlugin((prev) => prev || true)
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) setError(err.message)
      else setError('Nepodařilo se načíst detail herního sezení.')
    } finally {
      setLoading(false)
    }
  }, [sessionId])

  const fetchMessages = useCallback(async () => {
    try {
      const res = await api.get<{ messages: SessionMessage[] }>(`/sessions/${sessionId}/messages`)
      const newMsgs = res.messages || []
      setMessages((prev) => {
        if (
          prev.length === newMsgs.length &&
          prev[prev.length - 1]?.id === newMsgs[newMsgs.length - 1]?.id
        ) {
          return prev
        }
        return newMsgs
      })
    } catch {
      // silently ignore
    }
  }, [sessionId])

  useEffect(() => {
    fetchSession()
    fetchMessages()
    const interval = setInterval(fetchMessages, 5000)
    return () => clearInterval(interval)
  }, [fetchSession, fetchMessages])

  useEffect(() => {
    if (session?.participants) {
      const initial: Record<string, { score: number; isWinner: boolean }> = {}
      for (const p of session.participants) {
        initial[p.userId] = { score: p.score ?? 0, isWinner: Boolean(p.isWinner) }
      }
      setParticipantScores(initial)
    }
  }, [session?.participants])

  // Scroll ONLY the inside of the chat container without touching window scroll
  useEffect(() => {
    if (chatContainerRef.current && messages.length > prevMessagesCount.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight
    }
    prevMessagesCount.current = messages.length
  }, [messages.length])

  const isHost = session?.hostId === user?.id
  const isParticipant = session?.participants?.some((p) => p.userId === user?.id)
  const freeSlots = session ? Math.max(0, session.maxPlayers - (session.participants?.length || 0)) : 0

  const handleTogglePause = async () => {
    setActionError(null)
    setActionLoading(true)
    try {
      await api.patch(`/sessions/${sessionId}/state`, { gameState: { isPaused: !session?.gameState?.isPaused } })
      await fetchSession()
    } catch (err: unknown) {
      setActionError(err instanceof ApiError ? err.message : 'Nepodařilo se změnit stav pozastavení.')
    } finally {
      setActionLoading(false)
    }
  }

  const handlePluginStateChange = async (newPluginState: Record<string, unknown>) => {
    if (!session) return
    setSession((prev) => {
      if (!prev) return prev
      return { ...prev, gameState: { ...(prev.gameState ?? {}), ...newPluginState } }
    })
    try {
      await api.patch(`/sessions/${sessionId}/state`, { gameState: newPluginState })
    } catch (err) {
      console.error('Failed to sync plugin state:', err)
    }
  }

  const handleOpenFinishModal = () => {
    if (session?.participants) {
      const stateWins = (session.gameState?.wins as Record<string, number>) || {}
      let maxWins = 0
      for (const p of session.participants) {
        const w = stateWins[p.userId] ?? 0
        if (w > maxWins) maxWins = w
      }
      const initial: Record<string, { score: number; isWinner: boolean }> = {}
      for (const p of session.participants) {
        const pluginWins = stateWins[p.userId] ?? (p.score ?? 0)
        initial[p.userId] = {
          score: pluginWins,
          isWinner: maxWins > 0 ? stateWins[p.userId] === maxWins : Boolean(p.isWinner),
        }
      }
      setParticipantScores(initial)
    }
    setShowFinishModal(true)
  }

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
      setActionError(err instanceof ApiError ? err.message : 'Nepodařilo se dokončit sezení a uložit výsledky.')
    } finally {
      setActionLoading(false)
    }
  }

  const handleJoin = async () => {
    setActionError(null)
    setActionLoading(true)
    try {
      await api.post(`/sessions/${sessionId}/join`)
      await fetchSession()
      await fetchMessages()
    } catch (err: unknown) {
      setActionError(err instanceof ApiError ? err.message : 'Nepodařilo se připojit k sezení.')
    } finally {
      setActionLoading(false)
    }
  }

  const handleLeave = async () => {
    setActionError(null)
    setActionLoading(true)
    try {
      await api.post(`/sessions/${sessionId}/leave`)
      await fetchSession()
      await fetchMessages()
    } catch (err: unknown) {
      setActionError(err instanceof ApiError ? err.message : 'Nepodařilo se opustit sezení.')
    } finally {
      setActionLoading(false)
    }
  }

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
      setActionError(err instanceof ApiError ? err.message : 'Nepodařilo se změnit stav sezení.')
    } finally {
      setActionLoading(false)
    }
  }

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault()
    if (!newMessage.trim()) return
    try {
      await api.post(`/sessions/${sessionId}/messages`, { content: newMessage.trim() })
      setNewMessage('')
      await fetchMessages()
    } catch (err: unknown) {
      if (err instanceof ApiError) setActionError(err.message)
    }
  }

  // ── Loading
  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="h-5 w-32 bg-slate-800/50 rounded animate-pulse mb-6" />
        <div className="h-4 w-64 bg-slate-800/30 rounded animate-pulse mb-8" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-[60vh] bg-slate-900/40 rounded-xl animate-pulse" />
          <div className="h-[60vh] bg-slate-900/40 rounded-xl animate-pulse" />
        </div>
      </div>
    )
  }

  // ── Error
  if (error || !session) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-5">
        <SwordsIcon className="mx-auto h-12 w-12 text-slate-700" />
        <h1 className="text-xl font-semibold text-white">Sezení nebylo nalezeno</h1>
        <p className="text-sm text-slate-500">{error || 'Požadované herní sezení neexistuje nebo bylo zrušeno.'}</p>
        <Link to="/sessions" className="inline-block rounded-lg bg-indigo-600 px-5 py-2 text-xs font-medium text-white hover:bg-indigo-500 shadow-sm">
          Zpět na přehled
        </Link>
      </div>
    )
  }

  const formattedStartTime = new Date(session.startTime).toLocaleString('cs-CZ', {
    weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })

  const statusLabel = session.status === 'OPEN' ? 'Otevřeno'
    : session.status === 'IN_PROGRESS' ? (session.gameState?.isPaused ? 'Pozastaveno' : 'Probíhá')
    : session.status === 'COMPLETED' ? 'Dokončeno'
    : session.status

  const statusColor = session.status === 'OPEN' ? 'text-emerald-400'
    : session.status === 'IN_PROGRESS' ? 'text-sky-400'
    : session.status === 'COMPLETED' ? 'text-indigo-400'
    : 'text-slate-400'

  const hasPlugin = Boolean(session.plugin?.uiSchema)

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 flex flex-col" style={{ minHeight: 'calc(100vh - 72px)' }}>

      {/* ── Header ── */}
      <header className="mb-5">
        <div className="flex items-center gap-3 text-xs text-slate-500 mb-2">
          <Link to="/sessions" className="hover:text-slate-300 transition-colors">Sezení</Link>
          <span>/</span>
          <span className="text-slate-400">{session.game?.title || 'Hra'}</span>
          <span className="ml-auto font-mono text-indigo-400/80 text-[11px]">{session.inviteCode}</span>
        </div>

        <div className="flex items-baseline gap-3 mb-1">
          <h1 className="text-xl font-semibold text-white">{session.title}</h1>
          <span className={`text-[11px] font-medium ${statusColor}`}>{statusLabel}</span>
        </div>

        {session.description && (
          <p className="text-sm text-slate-500 mb-2 max-w-2xl">{session.description}</p>
        )}

        <div className="flex items-center gap-4 text-[11px] text-slate-500">
          <span>{formattedStartTime}</span>
          <span>{session.locationType === 'ONLINE' ? 'Online' : session.location || 'Osobní sraz'}</span>
          <span>{session.participants?.length || 0}/{session.maxPlayers} hráčů</span>
          <span>{session.experienceLevel}</span>
        </div>
      </header>

      {actionError && (
        <div className="text-xs text-red-400 bg-red-500/5 border border-red-500/10 rounded-lg px-3 py-2 mb-4">
          {actionError}
        </div>
      )}

      {/* ── Actions ── */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        {!isAuthenticated ? (
          <Link to="/login" className="text-xs text-indigo-400 hover:text-indigo-300 font-medium">
            Přihlaste se pro připojení →
          </Link>
        ) : isHost ? (
          <>
            {session.status === 'OPEN' && (
              <Btn onClick={() => handleStatusChange('IN_PROGRESS')} disabled={actionLoading} variant="primary">
                Zahájit hru
              </Btn>
            )}
            {session.status === 'IN_PROGRESS' && (
              <>
                <Btn onClick={handleTogglePause} disabled={actionLoading} variant={session.gameState?.isPaused ? 'primary' : 'ghost'}>
                  {session.gameState?.isPaused ? 'Pokračovat' : 'Pozastavit'}
                </Btn>
                <Btn onClick={handleOpenFinishModal} disabled={actionLoading} variant="ghost">
                  Dokončit hru
                </Btn>
                <Btn onClick={() => handleStatusChange('OPEN')} disabled={actionLoading} variant="ghost">
                  Vrátit zpět
                </Btn>
              </>
            )}
            <Btn onClick={() => handleStatusChange('CANCELLED')} disabled={actionLoading} variant="danger">
              Zrušit
            </Btn>
          </>
        ) : isParticipant ? (
          <Btn onClick={handleLeave} disabled={actionLoading} variant="danger">
            Opustit stůl
          </Btn>
        ) : session.status === 'COMPLETED' || session.status === 'CANCELLED' ? (
          <span className="text-xs text-slate-500">Sezení bylo ukončeno.</span>
        ) : freeSlots === 0 ? (
          <span className="text-xs text-slate-500">Stůl je plně obsazen.</span>
        ) : (
          <Btn onClick={handleJoin} disabled={actionLoading} variant="primary">
            {actionLoading ? 'Připojuji…' : 'Připojit se'}
          </Btn>
        )}

        {/* Panel toggles */}
        <div className="flex items-center gap-1 ml-auto">
          {hasPlugin && (
            <button
              type="button"
              onClick={() => setShowPlugin(!showPlugin)}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                showPlugin ? 'text-indigo-300 bg-indigo-500/15 border border-indigo-500/30' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              Plugin
            </button>
          )}
          {isParticipant && (
            <button
              type="button"
              onClick={() => setShowVideo(!showVideo)}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                showVideo ? 'text-emerald-300 bg-emerald-500/15 border border-emerald-500/30' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              Video
            </button>
          )}
        </div>
      </div>

      {/* ── Results (completed) ── */}
      {session.status === 'COMPLETED' && (
        <div className="mb-4">
          <h3 className="text-xs font-medium text-slate-400 mb-2">Výsledky</h3>
          <div className="flex flex-wrap gap-2">
            {[...(session.participants || [])]
              .sort((a, b) => (b.isWinner ? 1 : 0) - (a.isWinner ? 1 : 0) || ((b.score ?? 0) - (a.score ?? 0)))
              .map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${
                    p.isWinner ? 'bg-indigo-500/15 text-indigo-200 border border-indigo-500/30' : 'bg-slate-800/50 text-slate-300'
                  }`}
                >
                  {p.isWinner && <span className="text-indigo-400">★</span>}
                  <span className="font-medium">{p.user?.username}</span>
                  <span className="text-slate-500">{p.score ?? 0}b</span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ── Turn Tracker (shown when session has NO plugin) ── */}
      {!hasPlugin && isParticipant && session.status !== 'COMPLETED' && (
        <div className="mb-4">
          <SessionTurnTracker
            sessionId={sessionId}
            isHost={isHost}
            isParticipant={isParticipant}
            isPaused={Boolean(session.gameState?.isPaused)}
            onTogglePause={handleTogglePause}
          />
        </div>
      )}

      {/* ── Plugin (with integrated Primary Turn Tracker & Switcher) ── */}
      {showPlugin && hasPlugin && session.plugin?.uiSchema && (
        <div className="mb-4 rounded-xl border border-slate-800/60 bg-slate-900/40 p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-300">{session.plugin.name}</span>
            <button type="button" onClick={() => setShowPlugin(false)} className="text-slate-600 hover:text-slate-400 text-xs">✕</button>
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
                role: p.role,
              }))}
            sessionId={sessionId}
            isHost={isHost}
            isParticipant={isParticipant}
            isPaused={Boolean(session.gameState?.isPaused)}
            onTogglePause={handleTogglePause}
            hostId={session.hostId}
          />
        </div>
      )}

      {/* ── Video (collapsible) ── */}
      {showVideo && isParticipant && (
        <div className="mb-4">
          <SessionVideoCall sessionId={sessionId} isParticipant={isParticipant} />
        </div>
      )}

      {/* ── Main Content: Chat + Sidebar ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 flex-1 min-h-0">

        {/* Chat */}
        <div className="lg:col-span-2 flex flex-col bg-slate-900/30 rounded-xl border border-slate-800/40 overflow-hidden"
          style={{ height: 'clamp(300px, calc(100vh - 420px), 550px)' }}
        >
          <div className="px-4 py-2.5 border-b border-slate-800/40 flex items-center justify-between shrink-0">
            <span className="text-xs font-medium text-slate-300">Chat</span>
            <span className="text-[10px] text-slate-600">{messages.length}</span>
          </div>

          <div ref={chatContainerRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {messages.length === 0 ? (
              <p className="text-xs text-slate-600 text-center mt-8">Žádné zprávy</p>
            ) : (
              messages.map((msg) => {
                const isMine = msg.sender?.id === user?.id
                return (
                  <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                    <div className="flex items-center gap-1.5 mb-0.5 text-[10px] text-slate-600">
                      <span className="text-slate-400">{msg.sender?.username}</span>
                      <span>{new Date(msg.createdAt).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className={`rounded-lg px-3 py-1.5 text-xs max-w-[80%] ${
                      isMine ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-800/80 text-slate-200'
                    }`}>
                      {msg.content}
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {isParticipant ? (
            <form onSubmit={handleSendMessage} className="border-t border-slate-800/40 px-3 py-2 flex gap-2 shrink-0">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Zpráva…"
                className="flex-1 bg-transparent text-xs text-white placeholder-slate-600 focus:outline-none px-1 py-1"
              />
              <button type="submit" className="text-xs text-indigo-400 hover:text-indigo-300 font-medium px-2 transition-colors">
                Odeslat
              </button>
            </form>
          ) : (
            <div className="border-t border-slate-800/40 px-3 py-2 text-center text-[10px] text-slate-600 shrink-0">
              Připojte se pro přístup k chatu.
            </div>
          )}
        </div>

        {/* Sidebar: Players */}
        <div className="flex flex-col bg-slate-900/30 rounded-xl border border-slate-800/40 overflow-hidden"
          style={{ height: 'clamp(300px, calc(100vh - 420px), 550px)' }}
        >
          <div className="px-4 py-2.5 border-b border-slate-800/40 flex items-center justify-between shrink-0">
            <span className="text-xs font-medium text-slate-300">Hráči</span>
            <span className="text-[10px] text-slate-600">{session.participants?.length || 0}/{session.maxPlayers}</span>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
            {session.participants?.map((p) => (
              <div key={p.id} className="flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-slate-800/30 transition-colors">
                <div className="h-7 w-7 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-bold text-slate-300 shrink-0">
                  {p.user?.username?.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-white truncate">
                    {p.user?.username}
                    {p.role === 'HOST' && (
                      <span className="ml-1.5 text-[9px] text-indigo-400 font-medium">host</span>
                    )}
                  </p>
                </div>
                <div className="h-1.5 w-1.5 rounded-full bg-emerald-500/60 shrink-0" />
              </div>
            ))}

            {Array.from({ length: freeSlots }).map((_, i) => (
              <div key={`free-${i}`} className="flex items-center gap-2.5 px-2 py-2 rounded-lg">
                <div className="h-7 w-7 rounded-full border border-dashed border-slate-800 flex items-center justify-center text-[10px] text-slate-700 shrink-0">
                  +
                </div>
                <span className="text-[11px] text-slate-700">Volné místo</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Modal: Finish Game ── */}
      {showFinishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 rounded-xl border border-slate-800/60 p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-white">Ukončení hry</h3>
              <button type="button" onClick={() => setShowFinishModal(false)} className="text-slate-500 hover:text-white text-sm">✕</button>
            </div>

            <form onSubmit={handleFinishGame} className="space-y-3">
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {session.participants?.map((p) => {
                  const currentScore = participantScores[p.userId]?.score ?? 0
                  const isWinner = Boolean(participantScores[p.userId]?.isWinner)
                  return (
                    <div key={p.userId} className={`flex items-center justify-between gap-3 rounded-lg p-3 transition-colors ${
                      isWinner ? 'bg-indigo-500/10 ring-1 ring-indigo-500/30' : 'bg-slate-800/30'
                    }`}>
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded-full bg-slate-800 flex items-center justify-center text-[9px] font-bold text-slate-300">
                          {p.user?.username?.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-xs text-white">{p.user?.username}</p>
                          <label className="flex items-center gap-1 mt-0.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isWinner}
                              onChange={(e) => setParticipantScores((prev) => ({
                                ...prev,
                                [p.userId]: { score: prev[p.userId]?.score ?? 0, isWinner: e.target.checked },
                              }))}
                              className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500 h-3 w-3"
                            />
                            <span className="text-[10px] text-slate-500">Vítěz</span>
                          </label>
                        </div>
                      </div>
                      <input
                        type="number"
                        value={currentScore}
                        onChange={(e) => setParticipantScores((prev) => ({
                          ...prev,
                          [p.userId]: { isWinner: Boolean(prev[p.userId]?.isWinner), score: parseInt(e.target.value, 10) || 0 },
                        }))}
                        className="w-16 bg-transparent border-b border-slate-700 text-right text-xs text-white focus:border-indigo-500 focus:outline-none py-1"
                      />
                    </div>
                  )
                })}
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-800/40">
                <button type="submit" disabled={actionLoading}
                  className="flex-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 py-2 text-xs font-medium text-white transition-colors shadow-sm">
                  {actionLoading ? 'Ukládám…' : 'Uložit a dokončit'}
                </button>
                <button type="button" disabled={actionLoading} onClick={() => handleStatusChange('COMPLETED')}
                  className="rounded-lg px-3 py-2 text-xs text-slate-400 hover:text-slate-200 transition-colors">
                  Bez výsledků
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Tiny reusable button ── */
function Btn({ children, onClick, disabled, variant = 'ghost' }: {
  children: React.ReactNode
  onClick: () => void
  disabled?: boolean
  variant?: 'primary' | 'ghost' | 'danger'
}) {
  const base = 'rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-40'
  const styles = {
    primary: 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-sm',
    ghost: 'text-slate-400 hover:text-white hover:bg-slate-800/60',
    danger: 'text-red-400/80 hover:text-red-300 hover:bg-red-500/10',
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`${base} ${styles[variant]}`}>
      {children}
    </button>
  )
}
