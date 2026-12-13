import { useState, useEffect, useCallback, type FormEvent } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { SwordsIcon } from '../components/icons'
import { GroupMembersOnlyGate } from '../components/groups/GroupMembersOnlyGate'
import { SessionVideoCall } from '../components/SessionVideoCall'
import { SessionTurnTracker } from '../components/SessionTurnTracker'
import { PluginRenderer } from '../components/plugins/PluginRenderer'
import { SessionHeaderCard } from '../components/sessions/SessionHeaderCard'
import { SessionChatAndPlayers } from '../components/sessions/SessionChatAndPlayers'
import { SessionFinishModal } from '../components/sessions/SessionFinishModal'
import { useSessionRealtime } from '../hooks/useSessionRealtime'
import { api, ApiError } from '../lib/api'
import type { GameSession, SessionMessage } from '../types/api'

export const Route = createFileRoute('/sessions/$sessionId')({
  component: SessionRoomPage,
})

function SessionRoomPage() {
  const { sessionId: routeSessionParam } = Route.useParams()
  const { user, isAuthenticated } = useAuth()
  const navigate = useNavigate()

  const [session, setSession] = useState<GameSession | null>(null)
  const [messages, setMessages] = useState<SessionMessage[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [restrictedGroup, setRestrictedGroup] = useState<{ id: string; name: string } | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [showFinishModal, setShowFinishModal] = useState(false)
  const [participantScores, setParticipantScores] = useState<Record<string, { score: number; isWinner: boolean }>>({})

  // Workspace layout state
  const [showSidebar, setShowSidebar] = useState(true)
  const [showCallPanel, setShowCallPanel] = useState(true)
  const [showChatPanel, setShowChatPanel] = useState(true)
  const [videoPlacement, setVideoPlacement] = useState<'sidebar' | 'center'>('sidebar')

  const fetchSession = useCallback(async () => {
    try {
      const res = await api.get<{ session: GameSession }>(`/sessions/${routeSessionParam}`)
      setSession(res.session)
      setError(null)
      setRestrictedGroup(null)
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === 'GROUP_MEMBERS_ONLY' && err.group) {
        setRestrictedGroup(err.group)
        setError(null)
      } else {
        setRestrictedGroup(null)
        setError(err instanceof ApiError ? err.message : 'Nepodařilo se načíst detail herního stolu.')
      }
    } finally {
      setLoading(false)
    }
  }, [routeSessionParam])

  const resolvedSessionId = session?.id ?? ''

  const fetchMessages = useCallback(async () => {
    if (!resolvedSessionId) return
    try {
      const res = await api.get<{ messages: SessionMessage[] }>(`/sessions/${resolvedSessionId}/messages`)
      const newMsgs = res.messages || []
      setMessages((prev) =>
        prev.length === newMsgs.length && prev[prev.length - 1]?.id === newMsgs[newMsgs.length - 1]?.id ? prev : newMsgs
      )
    } catch {
      // ignore
    }
  }, [resolvedSessionId])

  useEffect(() => {
    void fetchSession()
  }, [fetchSession])

  const isHost = session?.hostId === user?.id
  const isParticipant = session?.participants?.some((p) => p.userId === user?.id)
  const freeSlots = session ? Math.max(0, session.maxPlayers - (session.participants?.length || 0)) : 0

  // Real-time Socket.io bridge for instant chat, participants, status, plugin state, and turn sync
  const { isConnected: isRealtimeConnected, sendChatMessage, broadcastGameState, advanceTurn } = useSessionRealtime({
    sessionId: resolvedSessionId,
    isAuthenticated,
    isParticipant: Boolean(isParticipant),
    onNewMessage: (msg) => {
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))
    },
    onGameStateChange: (newGameState) => {
      setSession((prev) => (prev ? { ...prev, gameState: newGameState } : prev))
    },
    onTurnChange: (newTurn) => {
      setSession((prev) =>
        prev
          ? {
              ...prev,
              gameState: {
                ...(prev.gameState ?? {}),
                turn: newTurn,
                currentTurnUserId: newTurn.currentUserId,
                roundNumber: newTurn.roundNumber,
              },
            }
          : prev
      )
    },
    onSessionUpdated: () => {
      void fetchSession()
    },
    onPlayerKicked: ({ userId: kickedUserId }) => {
      if (kickedUserId === user?.id) {
        setActionError('Byli jste odebráni z tohoto herního stolu hostitelem.')
      }
      void fetchSession()
    },
    onSessionCancelled: () => {
      void navigate({ to: '/sessions' })
    },
  })

  useEffect(() => {
    if (!resolvedSessionId) return
    void fetchMessages()
    if (isRealtimeConnected) return

    const interval = setInterval(() => {
      void fetchMessages()
    }, 10000)
    return () => clearInterval(interval)
  }, [resolvedSessionId, isRealtimeConnected, fetchMessages])

  useEffect(() => {
    if (session?.participants) {
      const initial: Record<string, { score: number; isWinner: boolean }> = {}
      for (const p of session.participants) {
        initial[p.userId] = { score: p.score ?? 0, isWinner: Boolean(p.isWinner) }
      }
      setParticipantScores(initial)
    }
  }, [session?.participants])

  const runAction = async (fn: () => Promise<void>, fallbackMsg: string) => {
    setActionError(null)
    setActionLoading(true)
    try {
      await fn()
    } catch (err: unknown) {
      setActionError(err instanceof ApiError ? err.message : fallbackMsg)
    } finally {
      setActionLoading(false)
    }
  }

  const handleTogglePause = () =>
    runAction(async () => {
      if (!resolvedSessionId) return
      const newPaused = !session?.gameState?.isPaused
      const updatedState = { ...(session?.gameState ?? {}), isPaused: newPaused }
      setSession((prev) => (prev ? { ...prev, gameState: updatedState } : prev))
      await broadcastGameState(updatedState)
      await fetchSession()
    }, 'Nepodařilo se změnit stav pozastavení.')

  const handlePluginStateChange = async (newPluginState: Record<string, unknown>) => {
    if (!session) return
    const merged = { ...(session.gameState ?? {}), ...newPluginState }
    setSession((prev) => (prev ? { ...prev, gameState: merged } : prev))
    await broadcastGameState(merged)
  }

  const handlePluginNextTurn = async () => {
    await advanceTurn()
    await fetchSession()
  }

  const handlePluginSaveScore = (score: number, isWinner: boolean) => {
    if (user?.id) {
      setParticipantScores((prev) => ({
        ...prev,
        [user.id]: { score, isWinner },
      }))
      if (isWinner && isHost) {
        setShowFinishModal(true)
      }
    }
  }

  const handleFinishGame = (e: FormEvent) => {
    e.preventDefault()
    runAction(async () => {
      if (!resolvedSessionId) return
      const results =
        session?.participants?.map((p) => ({
          userId: p.userId,
          score: participantScores[p.userId]?.score ?? 0,
          isWinner: Boolean(participantScores[p.userId]?.isWinner),
        })) || []
      await api.post(`/sessions/${resolvedSessionId}/finish`, { results })
      setShowFinishModal(false)
      await fetchSession()
    }, 'Nepodařilo se uložit výsledky.')
  }

  const handleJoinOrLeave = (action: 'join' | 'leave') =>
    runAction(async () => {
      if (!resolvedSessionId) return
      await api.post(`/sessions/${resolvedSessionId}/${action}`)
      await fetchSession()
      await fetchMessages()
    }, 'Akce se nezdařila.')

  const handleStatusChange = (newStatus: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED') =>
    runAction(async () => {
      if (!resolvedSessionId) return
      if (newStatus === 'CANCELLED') {
        await api.delete(`/sessions/${resolvedSessionId}`)
        await navigate({ to: '/sessions' })
        return
      }
      await api.patch(`/sessions/${resolvedSessionId}/status`, { status: newStatus })
      await fetchSession()
    }, 'Nepodařilo se změnit stav stolu.')

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault()
    if (!newMessage.trim()) return
    const text = newMessage.trim()
    setNewMessage('')
    try {
      await sendChatMessage(text)
    } catch (err: unknown) {
      if (err instanceof ApiError) setActionError(err.message)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-6 space-y-4">
        <div className="h-14 bg-slate-900 rounded-2xl animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 h-[540px] bg-slate-900 rounded-2xl animate-pulse" />
          <div className="h-[540px] bg-slate-900 rounded-2xl animate-pulse" />
        </div>
      </div>
    )
  }

  if (restrictedGroup) {
    return (
      <GroupMembersOnlyGate
        group={restrictedGroup}
        entityLabel="herní stůl"
        backTo="/sessions"
        backLabel="Zpět na herní stoly"
      />
    )
  }

  if (error || !session) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <SwordsIcon className="mx-auto h-12 w-12 text-slate-500" />
        <h1 className="text-xl font-bold text-white">Stůl nebyl nalezen</h1>
        <p className="text-sm text-slate-300">{error || 'Požadovaný stůl neexistuje nebo byl zrušen.'}</p>
        <Link to="/sessions" className="inline-block rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950">
          ← Zpět na herní stoly
        </Link>
      </div>
    )
  }

  const hasPlugin = Boolean(session.plugin?.uiSchema)
  const pluginStateObj: Record<string, unknown> =
    session.gameState && typeof session.gameState === 'object'
      ? ((session.gameState.pluginState && typeof session.gameState.pluginState === 'object'
          ? session.gameState.pluginState
          : session.gameState) as Record<string, unknown>)
      : {}

  return (
    <div className="mx-auto max-w-[1440px] px-3 sm:px-5 py-4 space-y-3">
      <SessionHeaderCard
        session={session}
        currentUserId={user?.id}
        isAuthenticated={isAuthenticated}
        isHost={isHost}
        isParticipant={isParticipant}
        freeSlots={freeSlots}
        actionLoading={actionLoading}
        showCallPanel={showCallPanel}
        setShowCallPanel={setShowCallPanel}
        showChatPanel={showChatPanel}
        setShowChatPanel={setShowChatPanel}
        showSidebar={showSidebar}
        setShowSidebar={setShowSidebar}
        videoPlacement={videoPlacement}
        setVideoPlacement={setVideoPlacement}
        onStatusChange={handleStatusChange}
        onTogglePause={handleTogglePause}
        onOpenFinishModal={() => setShowFinishModal(true)}
        onJoinOrLeave={handleJoinOrLeave}
      />

      {actionError && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs font-semibold text-rose-200">
          {actionError}
        </div>
      )}

      {/* Main 2-Column Session Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Call & Screen Share Panel (stays mounted so switching sidebar <-> center never drops WebRTC) */}
        {isParticipant && resolvedSessionId && (
          <div
            className={
              !showCallPanel || (!showSidebar && videoPlacement === 'sidebar')
                ? 'hidden'
                : videoPlacement === 'center'
                ? showSidebar
                  ? 'lg:col-span-8 lg:col-start-1 lg:row-start-1 w-full'
                  : 'lg:col-span-12 w-full'
                : 'lg:col-span-4 lg:col-start-9 lg:row-start-1 w-full'
            }
          >
            <SessionVideoCall
              sessionId={resolvedSessionId}
              isParticipant={Boolean(isParticipant)}
              placement={videoPlacement}
              onTogglePlacement={() => setVideoPlacement(videoPlacement === 'center' ? 'sidebar' : 'center')}
              onRequestCenterStage={() => {
                setVideoPlacement('center')
                setShowCallPanel(true)
              }}
              onHide={() => setShowCallPanel(false)}
            />
          </div>
        )}

        {/* Left Main Stage: Active Game Plugin (or Turn Tracker) */}
        <div
          className={`min-w-0 w-full space-y-3 ${
            showSidebar ? 'lg:col-span-8 lg:col-start-1' : 'lg:col-span-12'
          } ${isParticipant && showCallPanel && videoPlacement === 'center' ? 'lg:row-start-2' : 'lg:row-start-1 lg:row-span-2'}`}
        >
          {hasPlugin && session.plugin?.uiSchema ? (
            <section
              aria-label={session.plugin.name}
              className="rounded-2xl border border-slate-800/80 bg-[#0d111a] p-3 sm:p-5 overflow-hidden"
            >
              <PluginRenderer
                schema={session.plugin.uiSchema}
                state={pluginStateObj}
                onStateChange={handlePluginStateChange}
                readOnly={!isParticipant || session.status === 'COMPLETED'}
                currentUserId={user?.id}
                participants={session.participants
                  .filter((p) => p.status === 'JOINED')
                  .map((p) => ({ id: p.userId, username: p.user.username, avatarUrl: p.user.avatarUrl, role: p.role }))}
                sessionId={resolvedSessionId}
                isHost={isHost}
                isParticipant={isParticipant}
                isPaused={Boolean(session.gameState?.isPaused)}
                onTogglePause={handleTogglePause}
                hostId={session.hostId}
                activePlayerId={String(
                  (session.gameState?.pluginState as Record<string, unknown> | undefined)?.activePlayerId ??
                    (session.gameState as Record<string, unknown> | undefined)?.activePlayerId ??
                    session.gameState?.turn?.currentUserId ??
                    session.gameState?.currentTurnUserId ??
                    session.hostId ??
                    ''
                )}
                onNextTurn={handlePluginNextTurn}
                onSaveScore={handlePluginSaveScore}
              />
            </section>
          ) : (
            <div className="rounded-2xl border border-slate-800/80 bg-[#0d111a] p-5 space-y-4">
              {isParticipant && session.status !== 'COMPLETED' ? (
                <SessionTurnTracker
                  sessionId={resolvedSessionId}
                  currentUserId={user?.id}
                  isHost={isHost}
                  isParticipant={Boolean(isParticipant)}
                  isPaused={Boolean(session.gameState?.isPaused)}
                  externalTurn={session.gameState?.turn}
                  onTogglePause={handleTogglePause}
                />
              ) : (
                <div className="py-12 text-center space-y-2">
                  <h2 className="text-base font-bold text-white">{session.game?.title || 'Herní stůl'}</h2>
                  <p className="text-xs text-slate-400">
                    {session.description || 'Tento stůl běží bez herního pluginu. Použijte hovor a chat vpravo pro komunikaci.'}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Players & Score + Table Chat */}
        {showSidebar && (
          <aside
            className={`w-full lg:col-span-4 lg:col-start-9 space-y-3 ${
              isParticipant && showCallPanel && videoPlacement === 'sidebar'
                ? 'lg:row-start-2'
                : 'lg:row-start-1 lg:row-span-2'
            }`}
          >
            <SessionChatAndPlayers
              session={session}
              messages={messages}
              newMessage={newMessage}
              setNewMessage={setNewMessage}
              onSendMessage={handleSendMessage}
              currentUserId={user?.id}
              isParticipant={isParticipant}
              freeSlots={freeSlots}
              showChatPanel={showChatPanel}
              onToggleChatPanel={() => setShowChatPanel(!showChatPanel)}
            />
          </aside>
        )}
      </div>

      {showFinishModal && (
        <SessionFinishModal
          session={session}
          participantScores={participantScores}
          setParticipantScores={setParticipantScores}
          actionLoading={actionLoading}
          onClose={() => setShowFinishModal(false)}
          onFinishGame={handleFinishGame}
          onCompleteWithoutResults={() => handleStatusChange('COMPLETED')}
        />
      )}
    </div>
  )
}
