import { useState, type FormEvent } from 'react'
import { ChatPanel } from '../ChatPanel'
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
        <ChatPanel
          title="Chat u stolu"
          messages={messages}
          currentUserId={currentUserId}
          messageDraft={newMessage}
          onDraftChange={setNewMessage}
          onSubmit={onSendMessage}
          inputId="session-chat-message-input"
          isWritable={Boolean(isParticipant)}
          emptyMessage="Zatím zde nejsou žádné zprávy. Napište ostatním hráčům!"
          disabledMessage="Pro psaní zpráv se připojte ke stolu."
          onClose={onToggleChatPanel}
          className="h-[360px]"
        />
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
