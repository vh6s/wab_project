import { useRef, useEffect, type FormEvent } from 'react'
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
}

export function SessionChatAndPlayers({
  session,
  messages,
  newMessage,
  setNewMessage,
  onSendMessage,
  currentUserId,
  isParticipant,
  freeSlots,
}: SessionChatAndPlayersProps) {
  const chatContainerRef = useRef<HTMLDivElement>(null)
  const prevMessagesCount = useRef(0)

  useEffect(() => {
    if (chatContainerRef.current && messages.length > prevMessagesCount.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight
    }
    prevMessagesCount.current = messages.length
  }, [messages.length])

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Chat Box */}
      <section
        aria-labelledby="session-chat-heading"
        className="lg:col-span-2 flex flex-col rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden h-[420px]"
      >
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <h2 id="session-chat-heading" className="text-sm font-bold text-white">
            Chat u stolu
          </h2>
          <span className="text-xs text-slate-400">{messages.length} zpráv</span>
        </div>

        <div ref={chatContainerRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {messages.length === 0 ? (
            <p className="text-sm text-slate-400 text-center mt-10">
              Zatím zde nejsou žádné zprávy. Napište ostatním hráčům!
            </p>
          ) : (
            messages.map((msg) => {
              const isMine = msg.sender?.id === currentUserId
              return (
                <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                  <div className="flex items-center gap-2 mb-1 text-xs text-slate-400">
                    <span className="font-semibold text-slate-300">{msg.sender?.username}</span>
                    <span>
                      {new Date(msg.createdAt).toLocaleTimeString('cs-CZ', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <div
                    className={`rounded-xl px-4 py-2 text-sm max-w-[85%] ${
                      isMine
                        ? 'bg-amber-500 text-slate-950 font-medium'
                        : 'bg-slate-800 text-slate-100'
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
          <form onSubmit={onSendMessage} className="border-t border-slate-800 p-3 flex gap-2 shrink-0 bg-slate-950">
            <label htmlFor="chat-message-input" className="sr-only">
              Napsat zprávu do chatu
            </label>
            <input
              id="chat-message-input"
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Napište zprávu..."
              className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white placeholder-slate-400 focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              Odeslat
            </button>
          </form>
        ) : (
          <div className="border-t border-slate-800 p-3 text-center text-sm text-slate-400 bg-slate-950 shrink-0">
            Pro psaní zpráv se nejprve připojte ke stolu.
          </div>
        )}
      </section>

      {/* Players List */}
      <section
        aria-labelledby="session-players-heading"
        className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden h-[420px]"
      >
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <h2 id="session-players-heading" className="text-sm font-bold text-white">
            Hráči u stolu
          </h2>
          <span className="text-xs font-semibold text-emerald-400">
            {session.participants?.length || 0} / {session.maxPlayers}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {session.participants?.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-slate-800 flex items-center justify-center text-xs font-bold text-amber-400 shrink-0">
                  {p.user?.username?.charAt(0).toUpperCase()}
                </div>
                <span className="text-sm font-semibold text-white truncate">
                  {p.user?.username}
                </span>
              </div>
              {p.role === 'HOST' && (
                <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300 shrink-0">
                  Hostitel
                </span>
              )}
            </div>
          ))}

          {Array.from({ length: freeSlots }).map((_, i) => (
            <div
              key={`free-${i}`}
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-800 text-slate-400"
            >
              <div className="h-8 w-8 rounded-lg border border-dashed border-slate-700 flex items-center justify-center text-xs shrink-0">
                +
              </div>
              <span className="text-sm">Volné místo u stolu</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

