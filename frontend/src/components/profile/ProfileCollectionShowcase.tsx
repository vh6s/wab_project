import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { ProfileCollectionData } from '../../types/profile'
import { BookOpenIcon, DiceIcon } from '../icons'

interface ProfileCollectionShowcaseProps {
  collection: ProfileCollectionData
}

type CollectionFilter = 'ALL' | 'FAVORITES' | 'OWNED' | 'WISHLIST'

export function ProfileCollectionShowcase({ collection }: ProfileCollectionShowcaseProps) {
  const [filter, setFilter] = useState<CollectionFilter>('ALL')

  const filteredItems = useMemo(() => {
    if (filter === 'FAVORITES') return collection.items.filter((i) => i.isFavorite)
    if (filter === 'OWNED') return collection.items.filter((i) => i.isOwned)
    if (filter === 'WISHLIST') return collection.items.filter((i) => i.inWishlist)
    return collection.items
  }, [collection.items, filter])

  const tabs: Array<{ key: CollectionFilter; label: string; count: number }> = [
    { key: 'ALL', label: 'Vše', count: collection.items.length },
    { key: 'FAVORITES', label: 'Oblíbené', count: collection.summary.totalFavorites },
    { key: 'OWNED', label: 'Ve sbírce', count: collection.summary.totalOwned },
    { key: 'WISHLIST', label: 'Chci si zahrát', count: collection.summary.totalWishlist },
  ]

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <BookOpenIcon className="h-5 w-5 text-amber-400" />
          <div>
            <h2 className="text-lg font-bold text-white">Moje sbírka a oblíbené hry</h2>
            <p className="text-xs text-slate-400">
              Vlastním {collection.summary.totalOwned} • Oblíbené {collection.summary.totalFavorites} • Seznam přání {collection.summary.totalWishlist}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filtr sbírky her">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={filter === tab.key}
              onClick={() => setFilter(tab.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filter === tab.key
                  ? 'bg-amber-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-6 text-center">
          <p className="text-sm text-slate-300">V této části sbírky zatím nemáte žádné hry.</p>
          <Link
            to="/games"
            className="mt-3 inline-flex rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-slate-800"
          >
            Prohlédnout katalog her
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <Link
              key={item.id}
              to="/games/$gameId"
              params={{ gameId: item.game.id }}
              className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/75 p-3 transition hover:border-amber-500/40"
            >
              {item.game.imageUrl ? (
                <img
                  src={item.game.imageUrl}
                  alt={item.game.title}
                  className="h-12 w-12 shrink-0 rounded-xl border border-slate-800 object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-amber-400">
                  <DiceIcon className="h-6 w-6" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-white">
                  {item.game.title}
                </span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {item.isFavorite && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                      Oblíbená
                    </span>
                  )}
                  {item.isOwned && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                      Vlastním
                    </span>
                  )}
                  {item.inWishlist && (
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                      Chci hrát
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
