import { useState, type ReactNode } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { ListingCard } from '../components/bazaar/ListingCard'
import { ListingFilters } from '../components/bazaar/ListingFilters'
import { useBazaarListings } from '../hooks/useBazaarListings'
import { BAZAAR_PAGE_SIZE } from '../lib/bazaar-api'
import { EMPTY_BAZAAR_FILTERS } from '../lib/bazaar-format'
import type { BazaarFilters } from '../types/bazaar'

export const Route = createFileRoute('/market/')({
  component: MarketIndexPage,
})

const SKELETON_IDS = ['one', 'two', 'three', 'four', 'five', 'six']

const secondaryButtonClass =
  'rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors disabled:cursor-not-allowed disabled:opacity-40'

function MarketIndexPage() {
  const [filters, setFilters] = useState<BazaarFilters>(EMPTY_BAZAAR_FILTERS)
  const [offset, setOffset] = useState(0)
  const { items, total, isLoading, hasError } = useBazaarListings(filters, offset)

  const currentPage = Math.floor(offset / BAZAAR_PAGE_SIZE) + 1
  const totalPages = Math.max(1, Math.ceil(total / BAZAAR_PAGE_SIZE))

  function applyFilters(nextFilters: BazaarFilters) {
    setFilters(nextFilters)
    setOffset(0)
  }

  let content: ReactNode
  if (hasError) {
    content = (
      <p
        role="alert"
        className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200"
      >
        Nepodařilo se načíst inzeráty. Zkontrolujte připojení a zkuste to znovu.
      </p>
    )
  } else if (isLoading) {
    content = (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {SKELETON_IDS.map((skeletonId) => (
          <div key={skeletonId} className="h-72 animate-pulse rounded-2xl bg-slate-900" />
        ))}
      </div>
    )
  } else if (items.length === 0) {
    content = (
      <p className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-slate-300">
        Žádné inzeráty neodpovídají vašemu hledání.
      </p>
    )
  } else {
    content = (
      <>
        <p className="text-sm text-slate-400">Nalezeno inzerátů: {total}</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
        <nav aria-label="Stránkování inzerátů" className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setOffset(Math.max(0, offset - BAZAAR_PAGE_SIZE))}
            disabled={currentPage <= 1}
            className={secondaryButtonClass}
          >
            Předchozí
          </button>
          <p className="text-sm text-slate-300">
            Stránka {currentPage} z {totalPages}
          </p>
          <button
            type="button"
            onClick={() => setOffset(offset + BAZAAR_PAGE_SIZE)}
            disabled={currentPage >= totalPages}
            className={secondaryButtonClass}
          >
            Další
          </button>
        </nav>
      </>
    )
  }

  return (
    <div className="space-y-6">
      <header className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Bazar deskových her
        </h1>
        <p className="mt-2 max-w-2xl text-slate-300">
          Najděte hru, kterou hledáte, nebo nabídněte tu, kterou už nehrajete.
        </p>
      </header>

      <ListingFilters filters={filters} onApply={applyFilters} />

      {content}
    </div>
  )
}