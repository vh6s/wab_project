import { useState, type ReactNode } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { CreateListingModal } from '../components/bazaar/CreateListingModal'
import { ListingCard } from '../components/bazaar/ListingCard'
import { ListingFilters } from '../components/bazaar/ListingFilters'
import { PlusCircleIcon, XIcon } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { useBazaarListings } from '../hooks/useBazaarListings'
import { BAZAAR_PAGE_SIZE } from '../lib/bazaar-api'
import { EMPTY_BAZAAR_FILTERS } from '../lib/bazaar-format'
import type { BazaarFilters, BazaarListing } from '../types/bazaar'

export const Route = createFileRoute('/market/')({
  component: MarketIndexPage,
})

const SKELETON_IDS = ['one', 'two', 'three', 'four', 'five', 'six']

const secondaryButtonClass =
  'rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors disabled:cursor-not-allowed disabled:opacity-40'

function MarketIndexPage() {
  const { isAuthenticated, login } = useAuth()
  const [filters, setFilters] = useState<BazaarFilters>(EMPTY_BAZAAR_FILTERS)
  const [offset, setOffset] = useState(0)
  const [refreshKey, setRefreshKey] = useState(0)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [createdNotice, setCreatedNotice] = useState<string | null>(null)
  const { items, total, isLoading, hasError } = useBazaarListings(filters, offset, refreshKey)

  const currentPage = Math.floor(offset / BAZAAR_PAGE_SIZE) + 1
  const totalPages = Math.max(1, Math.ceil(total / BAZAAR_PAGE_SIZE))

  function applyFilters(nextFilters: BazaarFilters) {
    setFilters(nextFilters)
    setOffset(0)
  }

  function handleOpenCreate() {
    if (!isAuthenticated) {
      void login()
      return
    }
    setCreatedNotice(null)
    setIsCreateOpen(true)
  }

  function handleListingCreated(listing: BazaarListing) {
    setIsCreateOpen(false)
    setCreatedNotice(`Inzerát „${listing.title}“ byl úspěšně přidán do bazaru.`)
    setOffset(0)
    setRefreshKey((current) => current + 1)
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
      <header className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Bazar deskových her
          </h1>
          <p className="mt-2 max-w-2xl text-slate-300">
            Najděte hru, kterou hledáte, nebo nabídněte tu, kterou už nehrajete.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
        >
          <PlusCircleIcon className="h-5 w-5" />
          <span>Přidat inzerát</span>
        </button>
      </header>

      {createdNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200"
        >
          <span>{createdNotice}</span>
          <button
            type="button"
            onClick={() => setCreatedNotice(null)}
            aria-label="Zavřít oznámení"
            className="rounded-lg p-1 text-emerald-300 hover:bg-emerald-500/20 hover:text-white"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>
      )}

      <ListingFilters filters={filters} onApply={applyFilters} />

      {content}

      {isCreateOpen && (
        <CreateListingModal
          onClose={() => setIsCreateOpen(false)}
          onCreated={handleListingCreated}
        />
      )}
    </div>
  )
}