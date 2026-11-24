import { useState, useRef, useEffect, type FormEvent } from 'react'
import type { GameSession, SessionMessage } from '../../types/api'

interface SessionChatAndPlayersProps {
  session: GameSession
  messages: SessionMessage[]
  newMessage: string
  setNewMessage: (val: string) => void
  onSendMessage: (e: FormEvent) => void
  currentUserId?: string
  isParticipant?: boolean
  freeSlots: number
  showChatPanel: boolean
  onToggleChatPanel: () => void
}

const AVATAR_COLORS = [
  'bg-amber-500 text-slate-950',
  'bg-sky-500 text-white',
  'bg-emerald-500 text-slate-950',
  'bg-purple-500 text-white',
  'bg-rose-500 text-white',
]

export function SessionChatAndPlayers({
  session,
  messages,
  newMessage,
  setNewMessage,
  onSendMessage,
  currentUserId,
  isParticipant,
  freeSlots,
  showChatPanel,
  onToggleChatPanel,
}: SessionChatAndPlayersProps) {
  const [copiedInvite, setCopiedInvite] = useState(false)
  const chatContainerRef = useRef<HTMLDivElement>(null)
  const prevMessagesCount = useRef(0)

  useEffect(() => {
    if (chatContainerRef.current && messages.length > prevMessagesCount.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight
    }
    prevMessagesCount.current = messages.length
  }, [messages.length])

  const rawState = (session.gameState?.pluginState ?? session.gameState ?? {}) as Record<string, unknown>
  const nestedPluginState = (rawState.kcd_farkle ?? rawState) as Record<string, unknown>
  const pluginScores = (nestedPluginState.scores ?? rawState.scores ?? {}) as Record<string, number>
  const activePlayerId = String(
    session.gameState?.turn?.currentUserId ??
      nestedPluginState.activePlayerId ??
      session.gameState?.currentTurnUserId ??
      session.hostId ??
      ''
  )
  const rawTarget = nestedPluginState.targetScore ?? rawState.targetScore
  const targetScore = typeof rawTarget === 'number' && rawTarget > 0 ? rawTarget : null

  const handleCopyInvite = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {})
      setCopiedInvite(true)
      setTimeout(() => setCopiedInvite(false), 2000)
    }
  }

  return (
    <div className="space-y-3">
      {/* Players & Score Card */}
      <section
        aria-labelledby="session-players-heading"
        className="rounded-2xl border border-slate-800/80 bg-[#0d111a] p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 id="session-players-heading" className="text-sm font-bold text-white">
              Hráči a skóre
            </h2>
            <span className="text-xs font-semibold text-slate-400">
              {session.participants?.length || 0} / {session.maxPlayers}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          {session.participants?.map((p, idx) => {
            const isActive = p.userId === activePlayerId
            const score = pluginScores[p.userId] ?? p.score ?? 0
            const progressPct =
              targetScore !== null
                ? Math.min(100, Math.max(0, Math.round((Number(score) / targetScore) * 100)))
                : null
            const avatarColor = isActive ? AVATAR_COLORS[0] : AVATAR_COLORS[idx % AVATAR_COLORS.length]

            return (
              <div
                key={p.id}
                className={`rounded-xl border px-3.5 py-2.5 transition-colors ${
                  isActive
                    ? 'border-amber-500/40 bg-amber-500/[0.06]'
                    : 'border-slate-800/80 bg-[#121723]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${avatarColor}`}
                    >
                      {p.user?.username?.charAt(0).toUpperCase() || 'H'}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-white truncate">
                          {p.user?.username}
                        </span>
                        {p.role === 'HOST' && (
                          <span className="text-xs text-amber-400" title="Hostitel stolu">
                            👑
                          </span>
                        )}
                      </div>
                      {progressPct !== null && (
                        <div className="mt-1.5 h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-500 transition-all"
                            style={{ width: `${Math.max(progressPct, Number(score) > 0 ? 8 : 0)}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-white tabular-nums">
                      {Number(score).toLocaleString('cs-CZ')}
                    </div>
                    {isActive && (
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                        NA TAHU
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}

          {freeSlots > 0 && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="w-full flex items-center gap-2.5 rounded-xl border border-dashed border-slate-800 bg-[#101520] hover:border-slate-700 hover:bg-slate-900/80 px-3.5 py-2.5 text-left transition-colors"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-800/80 text-xs font-bold text-slate-400">
                +
              </span>
              <span className="text-xs font-medium text-slate-400">
                {copiedInvite
                  ? 'Odkaz na stůl byl zkopírován!'
                  : `${freeSlots} ${freeSlots === 1 ? 'volné místo' : freeSlots < 5 ? 'volná místa' : 'volných míst'} · pozvat hráče`}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Table Chat Card */}
      {showChatPanel ? (
        <section
          aria-labelledby="session-chat-heading"
          className="flex flex-col rounded-2xl border border-slate-800/80 bg-[#0d111a] overflow-hidden h-[360px]"
        >
          <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <h2 id="session-chat-heading" className="text-sm font-bold text-white">
                Chat u stolu
              </h2>
              <span className="text-xs text-slate-400">{messages.length} zpráv</span>
            </div>
            <button
              type="button"
              onClick={onToggleChatPanel}
              className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-400 hover:border-slate-700 hover:text-white transition-colors"
              title="Skrýt chat"
            >
              Skrýt
            </button>
          </div>

          <div ref={chatContainerRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {messages.length === 0 ? (
              <p className="text-xs text-slate-500 text-center mt-10">
                Zatím zde nejsou žádné zprávy. Napište ostatním hráčům!
              </p>
            ) : (
              messages.map((msg) => {
                const isMine = msg.sender?.id === currentUserId
                const timeStr = new Date(msg.createdAt).toLocaleTimeString('cs-CZ', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
                return (
                  <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                    <div className="flex items-center gap-1.5 mb-1 text-[11px] text-slate-400">
                      <span className="font-semibold text-slate-400">
                        {isMine ? 'Vy' : msg.sender?.username}
                      </span>
                      <span>{timeStr}</span>
                    </div>
                    <div
                      className={`rounded-2xl px-3.5 py-2 text-xs sm:text-sm max-w-[85%] ${
                        isMine
                          ? 'bg-amber-500 text-slate-950 font-bold rounded-br-sm'
                          : 'bg-[#171d2b] border border-slate-800/80 text-slate-100 rounded-bl-sm'
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {isParticipant ? (
            <form onSubmit={onSendMessage} className="border-t border-slate-800/80 p-2.5 flex gap-2 shrink-0 bg-[#0a0e16]">
              <label htmlFor="chat-message-input" className="sr-only">
                Napsat zprávu do chatu
              </label>
              <input
                id="chat-message-input"
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Napište zprávu..."
                className="flex-1 rounded-xl border border-slate-800 bg-[#121723] px-3.5 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Odeslat zprávu"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M22 2L11 13" />
                  <path d="M22 2L15 22L11 13L2 9L22 2Z" />
                </svg>
              </button>
            </form>
          ) : (
            <div className="border-t border-slate-800/80 p-2.5 text-center text-xs text-slate-400 bg-[#0a0e16] shrink-0">
              Pro psaní zpráv se připojte ke stolu.
            </div>
          )}
        </section>
      ) : (
        <button
          type="button"
          onClick={onToggleChatPanel}
          className="w-full flex items-center justify-between rounded-2xl border border-slate-800/80 bg-[#0d111a] hover:border-slate-700 px-4 py-3 text-xs font-semibold text-slate-300 transition-colors"
        >
          <span>Chat u stolu ({messages.length} zpráv)</span>
          <span className="text-amber-400">Zobrazit</span>
        </button>
      )}
    </div>
  )
}
