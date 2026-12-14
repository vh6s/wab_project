import { useAuth } from '../../context/AuthContext'
import { useBazaarChatSummary } from '../../hooks/useBazaarChatSummary'
import { formatUnreadMessages } from '../../lib/bazaar-chat-format'
import type { BazaarListing } from '../../types/bazaar'
import { ChatBubbleIcon } from './bazaar-icons'
import { ListingChatDrawer } from './ListingChatDrawer'

interface ListingChatProps {
  listing: BazaarListing
  isOpen: boolean
  selectedBuyerId: string | undefined
  onOpen: () => void
  onClose: () => void
  onSelectBuyer: (buyerId: string | undefined) => void
}

const baseButtonClass =
  'flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-colors'

export function ListingChat({
  listing,
  isOpen,
  selectedBuyerId,
  onOpen,
  onClose,
  onSelectBuyer,
}: ListingChatProps) {
  const { user, isLoading, login } = useAuth()
  const summary = useBazaarChatSummary(listing.id, user !== null)
  const isSeller = user?.id === listing.sellerId

  if (isLoading || (user && !summary)) {
    return <div className="h-12 animate-pulse rounded-xl bg-slate-900" />
  }

  if (!user || !summary) {
    return (
      <button
        type="button"
        onClick={() => void login()}
        className={`${baseButtonClass} bg-amber-500 text-slate-950 hover:bg-amber-400`}
      >
        <ChatBubbleIcon className="h-5 w-5" />
        Přihlásit se a napsat prodejci
      </button>
    )
  }

  if (!isSeller && listing.status === 'SOLD' && !summary.hasThread) {
    return (
      <p className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-center text-sm text-slate-400">
        Tento inzerát je již prodaný.
      </p>
    )
  }

  const hasUnread = summary.unreadCount > 0
  let label = 'Napsat prodejci'
  if (hasUnread) {
    label = formatUnreadMessages(summary.unreadCount)
  } else if (isSeller) {
    label = `Zprávy od zájemců (${summary.conversationCount})`
  } else if (summary.hasThread) {
    label = 'Otevřít konverzaci'
  }

  return (
    <>
            <button
        type="button"
        onClick={onOpen}
        className={`${baseButtonClass} ${
          hasUnread
            ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
            : 'border border-slate-700 bg-slate-900 text-white hover:bg-slate-800'
        }`}
      >
        <ChatBubbleIcon className="h-5 w-5" />
        {label}
        {hasUnread && (
          <span
            aria-hidden="true"
            className="rounded-full bg-slate-950 px-2 py-0.5 text-xs font-bold text-amber-400"
          >
            {summary.unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <ListingChatDrawer
          listing={listing}
          currentUserId={user.id}
          isSeller={isSeller}
          selectedBuyerId={selectedBuyerId}
          onSelectBuyer={onSelectBuyer}
          onClose={onClose}
        />
      )}
    </>
  )
}