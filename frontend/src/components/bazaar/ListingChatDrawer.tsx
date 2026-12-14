import { useEffect, useId, useRef } from 'react'
import { useBazaarConversations } from '../../hooks/useBazaarConversations'
import { formatPrice } from '../../lib/bazaar-format'
import type { BazaarListing } from '../../types/bazaar'
import { XIcon } from '../icons'
import { ConversationList } from './ConversationList'
import { MessageThread } from './MessageThread'

interface ListingChatDrawerProps {
  listing: BazaarListing
  currentUserId: string
  isSeller: boolean
  selectedBuyerId: string | undefined
  onSelectBuyer: (buyerId: string | undefined) => void
  onClose: () => void
}

export function ListingChatDrawer({
  listing,
  currentUserId,
  isSeller,
  selectedBuyerId,
  onSelectBuyer,
  onClose,
}: ListingChatDrawerProps) {
  const headingId = useId()
  const panelRef = useRef<HTMLElement>(null)
  const onCloseRef = useRef(onClose)
  const conversations = useBazaarConversations(listing.id, isSeller)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const previouslyFocused = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus()
    }
  }, [])

  const isThreadOpen = !isSeller || selectedBuyerId !== undefined
  const selectedConversation = conversations.find(
    (conversation) => conversation.buyer.id === selectedBuyerId
  )

  let title = 'Zprávy prodejci'
  if (isSeller) {
    title = isThreadOpen
      ? `Zprávy: ${selectedConversation?.buyer.username ?? 'zájemce'}`
      : 'Zprávy od zájemců'
  }

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Zavřít zprávy"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-slate-950/70"
      />

      <aside
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="absolute inset-y-0 right-0 flex w-full flex-col border-l border-slate-800 bg-slate-950 shadow-2xl outline-none md:w-[440px]"
      >
        <header className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            {isSeller && isThreadOpen && (
              <button
                type="button"
                onClick={() => onSelectBuyer(undefined)}
                className="shrink-0 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                ← Zpět
              </button>
            )}
            <h2 id={headingId} className="truncate text-base font-bold text-white">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zavřít zprávy"
            className="shrink-0 rounded-xl border border-slate-700 p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </header>

        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/60 px-4 py-2.5 text-sm">
          <p className="min-w-0 truncate font-semibold text-white">{listing.title}</p>
          <div className="flex shrink-0 items-center gap-2">
            <span className="font-bold text-amber-400">{formatPrice(listing.price)}</span>
            {listing.status === 'SOLD' && (
              <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-xs font-semibold text-rose-300">
                Prodáno
              </span>
            )}
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          {isThreadOpen ? (
            <MessageThread
              key={selectedBuyerId ?? 'mine'}
              listingId={listing.id}
              currentUserId={currentUserId}
              buyerId={selectedBuyerId}
            />
          ) : (
            <ConversationList conversations={conversations} onSelect={onSelectBuyer} />
          )}
        </div>
      </aside>
    </div>
  )
}