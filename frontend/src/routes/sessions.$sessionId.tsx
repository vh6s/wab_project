import { useState, useEffect, useCallback, type FormEvent } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { SwordsIcon } from '../components/icons'
import { SessionVideoCall } from '../components/SessionVideoCall'
import { SessionTurnTracker } from '../components/SessionTurnTracker'
import { PluginRenderer } from '../components/plugins/PluginRenderer'
import { SessionHeaderCard } from '../components/sessions/SessionHeaderCard'
import { SessionChatAndPlayers } from '../components/sessions/SessionChatAndPlayers'
import { SessionFinishModal } from '../components/sessions/SessionFinishModal'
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
  const [showPlugin, setShowPlugin] = useState(true)
  const [showVideo, setShowVideo] = useState(false)

  const fetchSession = useCallback(async () => {
    try {
      const res = await api.get<{ session: GameSession }>(`/sessions/${sessionId}`)
      setSession(res.session)
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Nepodařilo se načíst detail herního stolu.')
    } finally {
      setLoading(false)
    }
  }, [sessionId])

  const fetchMessages = useCallback(async () => {
    try {
      const res = await api.get<{ messages: SessionMessage[] }>(`/sessions/${sessionId}/messages`)
      const newMsgs = res.messages || []
      setMessages((prev) =>
        prev.length === newMsgs.length && prev[prev.length - 1]?.id === newMsgs[newMsgs.length - 1]?.id ? prev : newMsgs
      )
    } catch {
      // ignore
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

  const isHost = session?.hostId === user?.id
  const isParticipant = session?.participants?.some((p) => p.userId === user?.id)
  const freeSlots = session ? Math.max(0, session.maxPlayers - (session.participants?.length || 0)) : 0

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
      await api.patch(`/sessions/${sessionId}/state`, { gameState: { isPaused: !session?.gameState?.isPaused } })
      await fetchSession()
    }, 'Nepodařilo se změnit stav pozastavení.')

  const handlePluginStateChange = async (newPluginState: Record<string, unknown>) => {
    if (!session) return
    setSession((prev) => (prev ? { ...prev, gameState: { ...(prev.gameState ?? {}), ...newPluginState } } : prev))
    api.patch(`/sessions/${sessionId}/state`, { gameState: newPluginState }).catch(() => {})
  }

  const handleFinishGame = (e: FormEvent) => {
    e.preventDefault()
    runAction(async () => {
      const results =
        session?.participants?.map((p) => ({
          userId: p.userId,
          score: participantScores[p.userId]?.score ?? 0,
          isWinner: Boolean(participantScores[p.userId]?.isWinner),
        })) || []
      await api.post(`/sessions/${sessionId}/finish`, { results })
      setShowFinishModal(false)
      await fetchSession()
    }, 'Nepodařilo se uložit výsledky.')
  }

  const handleJoinOrLeave = (action: 'join' | 'leave') =>
    runAction(async () => {
      await api.post(`/sessions/${sessionId}/${action}`)
      await fetchSession()
      await fetchMessages()
    }, 'Akce se nezdařila.')

  const handleStatusChange = (newStatus: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED') =>
    runAction(async () => {
      if (newStatus === 'CANCELLED') {
        await api.delete(`/sessions/${sessionId}`)
        navigate({ to: '/sessions' })
        return
      }
      await api.patch(`/sessions/${sessionId}/status`, { status: newStatus })
      await fetchSession()
    }, 'Nepodařilo se změnit stav stolu.')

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

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 space-y-6">
        <div className="h-8 w-48 bg-slate-800 rounded animate-pulse" />
        <div className="h-96 bg-slate-900 rounded-2xl animate-pulse" />
      </div>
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      <SessionHeaderCard
        session={session}
        isAuthenticated={isAuthenticated}
        isHost={isHost}
        isParticipant={isParticipant}
        freeSlots={freeSlots}
        actionLoading={actionLoading}
        hasPlugin={hasPlugin}
        showPlugin={showPlugin}
        setShowPlugin={setShowPlugin}
        showVideo={showVideo}
        setShowVideo={setShowVideo}
        onStatusChange={handleStatusChange}
        onTogglePause={handleTogglePause}
        onOpenFinishModal={() => setShowFinishModal(true)}
        onJoinOrLeave={handleJoinOrLeave}
      />

      {actionError && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm font-semibold text-rose-200">
          {actionError}
        </div>
      )}

      {!hasPlugin && isParticipant && session.status !== 'COMPLETED' && (
        <SessionTurnTracker
          sessionId={sessionId}
          isHost={isHost}
          isParticipant={isParticipant}
          isPaused={Boolean(session.gameState?.isPaused)}
          onTogglePause={handleTogglePause}
        />
      )}

      {showPlugin && hasPlugin && session.plugin?.uiSchema && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3">
          <h2 className="text-base font-bold text-white">{session.plugin.name}</h2>
          <PluginRenderer
            schema={session.plugin.uiSchema}
            state={session.gameState?.pluginState ?? session.gameState ?? {}}
            onStateChange={handlePluginStateChange}
            readOnly={!isParticipant || session.status === 'COMPLETED'}
            currentUserId={user?.id}
            participants={session.participants
              .filter((p) => p.status === 'JOINED')
              .map((p) => ({ id: p.userId, username: p.user.username, avatarUrl: p.user.avatarUrl, role: p.role }))}
            sessionId={sessionId}
            isHost={isHost}
            isParticipant={isParticipant}
            isPaused={Boolean(session.gameState?.isPaused)}
            onTogglePause={handleTogglePause}
            hostId={session.hostId}
          />
        </section>
      )}

      {showVideo && isParticipant && <SessionVideoCall sessionId={sessionId} isParticipant={isParticipant} />}

      <SessionChatAndPlayers
        session={session}
        messages={messages}
        newMessage={newMessage}
        setNewMessage={setNewMessage}
        onSendMessage={handleSendMessage}
        currentUserId={user?.id}
        isParticipant={isParticipant}
        freeSlots={freeSlots}
      />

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
