import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useBazaarConversations } from '../../hooks/useBazaarConversations'
import type { BazaarListing } from '../../types/bazaar'
import { MessageThread } from './MessageThread'

interface ListingChatProps {
  listing: BazaarListing
}

const panelClass = 'space-y-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4'
const headingClass = 'text-sm font-bold uppercase tracking-wide text-slate-400'

export function ListingChat({ listing }: ListingChatProps) {
  const { user, login } = useAuth()
  const [selectedBuyerId, setSelectedBuyerId] = useState<string | null>(null)
  const isSeller = user?.id === listing.sellerId
  const conversations = useBazaarConversations(listing.id, isSeller)

  if (!user) {
    return (
      <section aria-label="Zprávy prodejci" className={panelClass}>
        <h2 className={headingClass}>Napsat prodejci</h2>
        <p className="text-sm text-slate-300">Pro kontaktování prodejce se prosím přihlaste.</p>
        <button
          type="button"
          onClick={() => void login()}
          className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 transition-colors"
        >
          Přihlásit se
        </button>
      </section>
    )
  }

  if (!isSeller) {
    return (
      <section aria-label="Zprávy prodejci" className={panelClass}>
        <h2 className={headingClass}>Napsat prodejci</h2>
        <MessageThread listingId={listing.id} currentUserId={user.id} />
      </section>
    )
  }

  const selected = conversations.find((conversation) => conversation.buyer.id === selectedBuyerId)

  return (
    <section aria-label="Zprávy od zájemců" className={panelClass}>
      <h2 className={headingClass}>Zprávy od zájemců</h2>

      {conversations.length === 0 ? (
        <p className="text-sm text-slate-300">Zatím vám nikdo nenapsal.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {conversations.map((conversation) => (
            <li key={conversation.buyer.id}>
              <button
                type="button"
                onClick={() => setSelectedBuyerId(conversation.buyer.id)}
                aria-pressed={conversation.buyer.id === selectedBuyerId}
                className={`rounded-xl border px-3.5 py-2 text-left text-sm transition-colors ${
                  conversation.buyer.id === selectedBuyerId
                    ? 'border-amber-500 bg-amber-500/10 text-amber-300'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <span className="block font-semibold">{conversation.buyer.username}</span>
                <span className="block max-w-48 truncate text-xs text-slate-400">
                  {conversation.lastMessage.content}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <MessageThread
          key={selected.buyer.id}
          listingId={listing.id}
          currentUserId={user.id}
          buyerId={selected.buyer.id}
        />
      )}
    </section>
  )
}