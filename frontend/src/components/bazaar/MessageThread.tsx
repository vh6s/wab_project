import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useBazaarThread } from '../../hooks/useBazaarThread'
import { postMessage } from '../../lib/bazaar-messages-api'

interface MessageThreadProps {
  listingId: string
  currentUserId: string
  buyerId?: string
}

export function MessageThread({ listingId, currentUserId, buyerId }: MessageThreadProps) {
  const { messages, hasError, refresh } = useBazaarThread(listingId, buyerId)
  const [draft, setDraft] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [hasSendFailed, setHasSendFailed] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const list = listRef.current
    if (list) {
      list.scrollTop = list.scrollHeight
    }
  }, [messages.length])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const content = draft.trim()
    if (!content || isSending) return

    setIsSending(true)
    setHasSendFailed(false)
    try {
      await postMessage(listingId, content, buyerId)
      setDraft('')
      refresh()
    } catch {
      setHasSendFailed(true)
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="space-y-3">
      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        aria-label="Zprávy"
        className="flex max-h-72 min-h-24 flex-col gap-2 overflow-y-auto rounded-xl bg-slate-900 p-3"
      >
        {messages.length === 0 && (
          <p className="m-auto text-sm text-slate-400">Zatím žádné zprávy. Napište první.</p>
        )}
        {messages.map((message) => {
          const isMine = message.senderId === currentUserId
          return (
            <div
              key={message.id}
              className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
                isMine
                  ? 'ml-auto bg-amber-500 text-slate-950'
                  : 'mr-auto bg-slate-800 text-white'
              }`}
            >
              {!isMine && (
                <p className="mb-0.5 text-xs font-semibold text-amber-400">
                  {message.sender.username}
                </p>
              )}
              <p className="whitespace-pre-line break-words">{message.content}</p>
              <p className={`mt-1 text-[11px] ${isMine ? 'text-slate-800' : 'text-slate-400'}`}>
                {new Date(message.createdAt).toLocaleString('cs-CZ', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}
              </p>
            </div>
          )
        })}
      </div>

      {hasError && (
        <p role="alert" className="text-sm text-rose-300">
          Zprávy se nepodařilo načíst. Zkuste to prosím znovu.
        </p>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2">
        <label htmlFor={`bazaar-message-${buyerId ?? 'mine'}`} className="sr-only">
          Vaše zpráva
        </label>
        <input
          id={`bazaar-message-${buyerId ?? 'mine'}`}
          type="text"
          value={draft}
          maxLength={1000}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Napište zprávu..."
          className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
        />
        <button
          type="submit"
          disabled={isSending || draft.trim().length === 0}
          className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSending ? 'Odesílám...' : 'Odeslat'}
        </button>
      </form>

      {hasSendFailed && (
        <p role="alert" className="text-sm text-rose-300">
          Zprávu se nepodařilo odeslat. Zkuste to prosím znovu.
        </p>
      )}
    </div>
  )
}