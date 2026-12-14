import { useState, type ReactNode } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { ListingChat } from '../components/bazaar/ListingChat'
import { ListingFormModal } from '../components/bazaar/ListingFormModal'
import { ListingSellerActions } from '../components/bazaar/ListingSellerActions'
import { ShoppingBagIcon, UserIcon } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { useBazaarListing } from '../hooks/useBazaarListing'
import { getListingImageUrl } from '../lib/bazaar-image'
import { formatDate, formatPrice, getConditionLabel } from '../lib/bazaar-format'

interface ListingDetailSearch {
  chat?: 'open'
  buyerId?: string
}

export const Route = createFileRoute('/market/$listingId')({
  validateSearch: (search: Record<string, unknown>): ListingDetailSearch => ({
    ...(search.chat === 'open' ? { chat: 'open' as const } : {}),
    ...(typeof search.buyerId === 'string' && search.buyerId !== ''
      ? { buyerId: search.buyerId }
      : {}),
  }),
  component: ListingDetailPage,
})

const linkClass = 'inline-flex items-center gap-1 text-sm font-semibold text-amber-400 hover:text-amber-300'

function BackLink() {
  return (
    <Link to="/market" className={linkClass}>
      ← Zpět do bazaru
    </Link>
  )
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-4">
      <BackLink />
      <p
        role="status"
        className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-slate-300"
      >
        {children}
      </p>
    </div>
  )
}

function ListingDetailPage() {
  const { listingId } = Route.useParams()
  const { chat, buyerId } = Route.useSearch()
  const { user } = useAuth()
  const navigate = useNavigate()
  const navigateInRoute = Route.useNavigate()
  const { listing, loadState, refresh } = useBazaarListing(listingId)
  const [isEditing, setIsEditing] = useState(false)

  function openChat() {
    void navigateInRoute({ search: (previous) => ({ ...previous, chat: 'open' as const }) })
  }

  function closeChat() {
    void navigateInRoute({ search: {}, replace: true })
  }

  function selectBuyer(nextBuyerId: string | undefined) {
    void navigateInRoute({
      search: nextBuyerId ? { chat: 'open' as const, buyerId: nextBuyerId } : { chat: 'open' as const },
      replace: true,
    })
  }

  if (loadState === 'notFound') {
    return <Notice>Tento inzerát už neexistuje.</Notice>
  }
  if (loadState === 'error') {
    return <Notice>Nepodařilo se načíst inzerát. Zkontrolujte připojení a zkuste to znovu.</Notice>
  }
  if (!listing) {
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-900" />
  }

  const isSeller = user?.id === listing.sellerId
  const isSold = listing.status === 'SOLD'
  const imageUrl = getListingImageUrl(listing)

  return (
    <div className="space-y-6">
      <BackLink />

      <article className="grid items-start gap-6 rounded-3xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6 md:grid-cols-2">
        <div className="flex aspect-square w-full items-center justify-center self-start overflow-hidden rounded-2xl bg-slate-900">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={listing.game?.title ?? listing.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-slate-500">
              <ShoppingBagIcon className="h-12 w-12" />
              <span className="text-sm font-medium">Bez fotografie</span>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <header className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <h1 className="break-words text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {listing.title}
              </h1>
              {listing.game && (
                <Link to="/games/$gameId" params={{ gameId: listing.game.id }} className={linkClass}>
                  Detail hry: {listing.game.title}
                </Link>
              )}
            </div>
            {isSeller && (
              <ListingSellerActions
                listing={listing}
                onEdit={() => setIsEditing(true)}
                onChanged={refresh}
                onDeleted={() => void navigate({ to: '/market' })}
              />
            )}
          </header>

          <p className="text-3xl font-extrabold text-white">{formatPrice(listing.price)}</p>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {isSold && (
              <span className="rounded-full bg-rose-500/15 px-2.5 py-1 font-semibold text-rose-300">
                Prodáno
              </span>
            )}
            <span className="rounded-full bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-400">
              {getConditionLabel(listing.condition)}
            </span>
            {listing.city && (
              <span className="rounded-full bg-slate-800 px-2.5 py-1 text-slate-300">
                {listing.city}
              </span>
            )}
          </div>

          {listing.description && (
            <p className="whitespace-pre-line break-words text-slate-300">{listing.description}</p>
          )}

          <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-3">
            {listing.seller.avatarUrl ? (
              <img
                src={listing.seller.avatarUrl}
                alt={listing.seller.username}
                className="h-10 w-10 rounded-full border border-slate-700 object-cover"
              />
            ) : (
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-amber-400">
                <UserIcon className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{listing.seller.username}</p>
              <p className="text-xs text-slate-400">Vystaveno {formatDate(listing.createdAt)}</p>
            </div>
          </div>

          <ListingChat
            listing={listing}
            isOpen={chat === 'open'}
            selectedBuyerId={buyerId}
            onOpen={openChat}
            onClose={closeChat}
            onSelectBuyer={selectBuyer}
          />
        </div>
      </article>

      {isEditing && (
        <ListingFormModal
          listing={listing}
          onClose={() => setIsEditing(false)}
          onSaved={() => {
            setIsEditing(false)
            refresh()
          }}
        />
      )}
    </div>
  )
}