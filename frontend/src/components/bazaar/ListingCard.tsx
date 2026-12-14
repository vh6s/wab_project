import { Link } from '@tanstack/react-router'
import { ShoppingBagIcon } from '../icons'
import { getListingImageUrl } from '../../lib/bazaar-image'
import { formatDate, formatPrice, getConditionLabel } from '../../lib/bazaar-format'
import type { BazaarListing } from '../../types/bazaar'

interface ListingCardProps {
  listing: BazaarListing
}

export function ListingCard({ listing }: ListingCardProps) {
  const imageUrl = getListingImageUrl(listing)

  return (
    <Link to="/market/$listingId" params={{ listingId: listing.id }} className="group block h-full">
      <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 transition-colors group-hover:border-amber-500/50">
        <div className="flex h-40 items-center justify-center bg-slate-900">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={listing.game?.title ?? listing.title}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <ShoppingBagIcon className="h-10 w-10 text-slate-600" />
          )}
        </div>

        <div className="flex flex-1 flex-col gap-3 p-4">
          <div>
            <h3 className="line-clamp-2 text-base font-bold text-white">{listing.title}</h3>
            {listing.game && (
              <p className="mt-0.5 truncate text-xs text-slate-400">{listing.game.title}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-400">
              {getConditionLabel(listing.condition)}
            </span>
            {listing.city && (
              <span className="rounded-full bg-slate-800 px-2.5 py-1 text-slate-300">
                {listing.city}
              </span>
            )}
          </div>

          <div className="mt-auto flex items-end justify-between gap-2">
            <p className="text-lg font-extrabold text-white">{formatPrice(listing.price)}</p>
            <div className="text-right text-xs text-slate-400">
              <p className="truncate">{listing.seller.username}</p>
              <p>{formatDate(listing.createdAt)}</p>
            </div>
          </div>
        </div>
      </article>
    </Link>
  )
}