import { Link } from '@tanstack/react-router'
import { formatPrice, getConditionLabel } from '../../lib/bazaar-format'
import type { ProfileBazaarListing } from '../../types/profile'
import { ShoppingBagIcon } from '../icons'

interface ProfileBazaarListingsCardProps {
  listings: ProfileBazaarListing[]
}

export function ProfileBazaarListingsCard({ listings }: ProfileBazaarListingsCardProps) {
  return (
    <section
      aria-labelledby="profile-bazaar-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShoppingBagIcon aria-hidden="true" className="h-5 w-5 text-amber-400" />
          <h2 id="profile-bazaar-heading" className="text-lg font-bold text-white">
            Moje inzeráty v bazaru ({listings.length})
          </h2>
        </div>
        <Link to="/market" className="text-xs font-semibold text-amber-400 hover:text-amber-300">
          Přejít do bazaru →
        </Link>
      </div>

      {listings.length === 0 ? (
        <p className="text-sm text-slate-400">
          Zatím nemáte v bazaru žádný aktivní inzerát. Máte doma hru, kterou už nehrajete? Nabídněte
          ji ostatním hráčům.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((listing) => (
            <Link
              key={listing.id}
              to="/market/$listingId"
              params={{ listingId: listing.id }}
              className="group flex items-center gap-3.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 transition-colors hover:border-amber-500/50"
            >
              {listing.game?.imageUrl ? (
                <img
                  src={listing.game.imageUrl}
                  alt={listing.game.title}
                  className="h-14 w-14 shrink-0 rounded-lg border border-slate-800 object-cover"
                />
              ) : (
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-500">
                  <ShoppingBagIcon aria-hidden="true" className="h-6 w-6" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white group-hover:text-amber-400">
                  {listing.title}
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-amber-300">
                  {formatPrice(listing.price)}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-slate-400">
                  {getConditionLabel(listing.condition)}
                  {listing.city ? ` · ${listing.city}` : ''}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
