import { Link } from '@tanstack/react-router'
import { formatMessageTime } from '../../lib/bazaar-chat-format'
import type { BazaarUnreadThread } from '../../types/bazaar-messages'

interface BazaarUnreadListProps {
  threads: BazaarUnreadThread[]
  onNavigate: () => void
}

function getChatSearch(thread: BazaarUnreadThread): { chat: 'open'; buyerId?: string } {
  return thread.role === 'seller'
    ? { chat: 'open', buyerId: thread.buyer.id }
    : { chat: 'open' }
}

export function BazaarUnreadList({ threads, onNavigate }: BazaarUnreadListProps) {
  return (
    <ul className="space-y-1">
      {threads.map((thread) => (
        <li key={`${thread.listing.id}:${thread.buyer.id}`}>
          <Link
            to="/market/$listingId"
            params={{ listingId: thread.listing.id }}
            search={getChatSearch(thread)}
            onClick={onNavigate}
            className="block rounded-xl px-3 py-2.5 transition-colors hover:bg-slate-900"
          >
            <span className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-semibold text-white">{thread.sender.username}</span>
              <span className="shrink-0 text-xs text-slate-400">
                {formatMessageTime(thread.lastMessage.createdAt)}
              </span>
            </span>
            <span className="block truncate text-xs font-medium text-amber-400">{thread.listing.title}</span>
            <span className="mt-0.5 flex items-center justify-between gap-2">
              <span className="truncate text-xs text-slate-300">{thread.lastMessage.content}</span>
              <span
                aria-label={`Nepřečtené zprávy: ${thread.unreadCount}`}
                className="shrink-0 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-slate-950"
              >
                {thread.unreadCount}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}