import { useEffect, useRef, type FormEventHandler } from 'react'
import type { ChatMessage } from '../types/api'

interface ChatPanelProps {
  title: string
  messages: ChatMessage[]
  currentUserId?: string
  messageDraft: string
  onDraftChange: (value: string) => void
  onSubmit: FormEventHandler<HTMLFormElement>
  inputId: string
  isWritable: boolean
  isLoading?: boolean
  isSending?: boolean
  error?: string | null
  emptyMessage: string
  disabledMessage: string
  onClose?: () => void
  className?: string
}

export function ChatPanel({
  title,
  messages,
  currentUserId,
  messageDraft,
  onDraftChange,
  onSubmit,
  inputId,
  isWritable,
  isLoading = false,
  isSending = false,
  error,
  emptyMessage,
  disabledMessage,
  onClose,
  className = '',
}: ChatPanelProps) {
  const chatContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight
    }
  }, [messages.length])

  return (
    <section
      aria-label={title}
      className={`flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0d111a] ${className}`}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-slate-800/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-white">{title}</h2>
          <span className="text-xs text-slate-400">{messages.length} zpráv</span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-400 transition-colors hover:border-slate-700 hover:text-white"
          >
            Skrýt
          </button>
        )}
      </div>

      <div ref={chatContainerRef} aria-live="polite" className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {isLoading ? (
          <p className="mt-10 text-center text-xs text-slate-500">Načítám zprávy...</p>
        ) : messages.length === 0 ? (
          <p className="mt-10 text-center text-xs text-slate-500">{emptyMessage}</p>
        ) : (
          messages.map((message) => {
            const isMine = message.sender.id === currentUserId
            const time = new Date(message.createdAt).toLocaleTimeString('cs-CZ', {
              hour: '2-digit',
              minute: '2-digit',
            })

            return (
              <div key={message.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                <div className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                  <span className="font-semibold">{isMine ? 'Vy' : message.sender.username}</span>
                  <span>{time}</span>
                </div>
                <p
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-xs sm:text-sm ${
                    isMine
                      ? 'rounded-br-sm bg-amber-500 font-bold text-slate-950'
                      : 'rounded-bl-sm border border-slate-800/80 bg-[#171d2b] text-slate-100'
                  }`}
                >
                  {message.content}
                </p>
              </div>
            )
          })
        )}
      </div>

      {error && (
        <p role="alert" className="border-t border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}

      {isWritable ? (
        <form onSubmit={onSubmit} className="flex shrink-0 gap-2 border-t border-slate-800/80 bg-[#0a0e16] p-2.5">
          <label htmlFor={inputId} className="sr-only">
            Napsat zprávu
          </label>
          <input
            id={inputId}
            type="text"
            required
            maxLength={2000}
            value={messageDraft}
            onChange={(event) => onDraftChange(event.target.value)}
            placeholder="Napište zprávu..."
            disabled={isSending}
            className="min-w-0 flex-1 rounded-xl border border-slate-800 bg-[#121723] px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none sm:text-sm"
          />
          <button
            type="submit"
            aria-label="Odeslat zprávu"
            disabled={isSending || !messageDraft.trim()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M22 2L11 13" />
              <path d="M22 2L15 22L11 13L2 9L22 2Z" />
            </svg>
          </button>
        </form>
      ) : (
        <div className="shrink-0 border-t border-slate-800/80 bg-[#0a0e16] p-2.5 text-center text-xs text-slate-400">
          {disabledMessage}
        </div>
      )}
    </section>
  )
}
