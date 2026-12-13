import type { ReactNode } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { ListingSellerActions } from '../components/bazaar/ListingSellerActions'
import { ListingChat } from '../components/bazaar/ListingChat'
import { ShoppingBagIcon, UserIcon } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { useBazaarListing } from '../hooks/useBazaarListing'
import { formatDate, formatPrice, getConditionLabel } from '../lib/bazaar-format'

export const Route = createFileRoute('/market/$listingId')({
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
  const { user } = useAuth()
  const navigate = useNavigate()
  const { listing, loadState, refresh } = useBazaarListing(listingId)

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
  const imageUrl = listing.game?.imageUrl ?? null

  return (
    <div className="space-y-6">
      <BackLink />

      <article className="grid gap-6 rounded-3xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6 md:grid-cols-2">
        <div className="flex min-h-64 items-center justify-center overflow-hidden rounded-2xl bg-slate-900">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={listing.game?.title ?? listing.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <ShoppingBagIcon className="h-16 w-16 text-slate-600" />
          )}
        </div>

        <div className="space-y-4">
          <header className="space-y-1">
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {listing.title}
            </h1>
            {listing.game && (
              <Link to="/games/$gameId" params={{ gameId: listing.game.id }} className={linkClass}>
                Detail hry: {listing.game.title}
              </Link>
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
            <p className="whitespace-pre-line text-slate-300">{listing.description}</p>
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

          <ListingChat listing={listing} />
          
          {isSeller && (
            <ListingSellerActions
              listing={listing}
              onChanged={refresh}
              onDeleted={() => void navigate({ to: '/market' })}
            />
          )}
        </div>
      </article>
    </div>
  )
}