import { formatMessageTime } from '../../lib/bazaar-chat-format'
import type { BazaarConversation } from '../../types/bazaar-messages'
import { UserIcon } from '../icons'

interface ConversationListProps {
  conversations: BazaarConversation[]
  onSelect: (buyerId: string) => void
}

export function ConversationList({ conversations, onSelect }: ConversationListProps) {
  if (conversations.length === 0) {
    return <p className="m-auto px-6 text-center text-sm text-slate-400">Zatím vám nikdo nenapsal.</p>
  }

  return (
    <ul className="min-h-0 flex-1 divide-y divide-slate-800 overflow-y-auto">
      {conversations.map((conversation) => {
        const { buyer, lastMessage, unreadCount } = conversation
        return (
          <li key={buyer.id}>
            <button
              type="button"
              onClick={() => onSelect(buyer.id)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-900"
            >
              {buyer.avatarUrl ? (
                <img
                  src={buyer.avatarUrl}
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-full border border-slate-700 object-cover"
                />
              ) : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-amber-400">
                  <UserIcon className="h-5 w-5" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-white">{buyer.username}</span>
                  <span className="shrink-0 text-xs text-slate-400">
                    {formatMessageTime(lastMessage.createdAt)}
                  </span>
                </span>
                <span className="mt-0.5 flex items-center justify-between gap-2">
                  <span
                    className={`truncate text-xs ${
                      unreadCount > 0 ? 'font-semibold text-slate-200' : 'text-slate-400'
                    }`}
                  >
                    {lastMessage.content}
                  </span>
                  {unreadCount > 0 && (
                    <span
                      aria-label={`Nepřečtené zprávy: ${unreadCount}`}
                      className="shrink-0 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-slate-950"
                    >
                      {unreadCount}
                    </span>
                  )}
                </span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}