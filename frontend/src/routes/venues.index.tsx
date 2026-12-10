import { useEffect, useState, type FormEvent } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { StoreIcon } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { ApiError, api } from '../lib/api'
import type { VenueProfile, VenueProfilesListResponse } from '../types/venue'

export const Route = createFileRoute('/venues/')({ component: VenuesPage })

const PAGE_LIMIT = 12

function VenuesPage() {
  const { isAuthenticated } = useAuth()
  const [venueProfiles, setVenueProfiles] = useState<VenueProfile[]>([])
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    setErrorMessage(null)
    api
      .get<VenueProfilesListResponse>('/venues', {
        search: search || undefined,
        limit: PAGE_LIMIT,
        offset,
      })
      .then((response) => {
        if (!isCancelled) {
          setVenueProfiles(response.venueProfiles)
          setTotal(response.pagination.total)
        }
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setErrorMessage(
            error instanceof ApiError
              ? error.message
              : 'Herny se nepodařilo načíst. Zkontrolujte připojení a zkuste to znovu.'
          )
        }
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [offset, search])

  const handleSearch = (event: FormEvent) => {
    event.preventDefault()
    setOffset(0)
    setSearch(searchInput.trim())
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            <StoreIcon className="h-4 w-4" />
            Herny a herní kavárny
          </div>
          <h1 className="mt-3 text-3xl font-extrabold text-white">Objevte herny</h1>
          <p className="mt-1 text-sm text-slate-400">
            Najděte místo, kde si můžete zahrát nebo zapůjčit deskovou hru.
          </p>
        </div>
        {isAuthenticated && (
          <div className="flex flex-wrap gap-2">
            <Link
              to="/venues/loans"
              className="inline-flex items-center justify-center rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
            >
              Moje výpůjčky
            </Link>
            <Link
              to="/venues/manage"
              className="inline-flex items-center justify-center rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
            >
              Spravovat moje herny
            </Link>
          </div>
        )}
      </header>

      <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="venue-search" className="sr-only">Hledat hernu</label>
        <input
          id="venue-search"
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Hledat podle názvu nebo města…"
          className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
        />
        <button type="submit" className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400">
          Hledat
        </button>
      </form>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          {errorMessage}
        </p>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Načítání heren">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-44 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/70" />
          ))}
        </div>
      ) : venueProfiles.length === 0 ? (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center">
          <StoreIcon className="mx-auto h-10 w-10 text-amber-400" />
          <h2 className="mt-3 text-lg font-bold text-white">Žádné herny jsme nenašli</h2>
          <p className="mt-1 text-sm text-slate-400">
            Zkuste upravit hledání nebo se podívejte znovu později.
          </p>
        </section>
      ) : (
        <>
          <section aria-label="Seznam heren" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {venueProfiles.map((venue) => (
              <article key={venue.id} className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                <h2 className="text-lg font-bold text-white">{venue.name}</h2>
                <p className="mt-1 text-sm text-slate-400">{venue.city}</p>
                {venue.description && (
                  <p className="mt-3 line-clamp-3 text-sm text-slate-300">{venue.description}</p>
                )}
                <p className="mt-4 text-xs text-slate-400">
                  {venue.games.length} {venue.games.length === 1 ? 'hra' : 'her'} v nabídce
                </p>
                <Link
                  to="/venues/$venueProfileId"
                  params={{ venueProfileId: venue.id }}
                  className="mt-5 inline-flex w-fit rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-amber-300 hover:border-amber-500/50"
                >
                  Zobrazit profil
                </Link>
              </article>
            ))}
          </section>
          <nav aria-label="Stránkování heren" className="flex items-center justify-between border-t border-slate-800 pt-4">
            <span className="text-sm text-slate-400">
              Zobrazeno {offset + 1}–{Math.min(offset + venueProfiles.length, total)} z {total}
            </span>
            <div className="flex gap-2">
              <button type="button" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))} className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 disabled:opacity-40">
                Předchozí
              </button>
              <button type="button" disabled={offset + PAGE_LIMIT >= total} onClick={() => setOffset(offset + PAGE_LIMIT)} className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 disabled:opacity-40">
                Další
              </button>
            </div>
          </nav>
        </>
      )}
    </main>
  )
}
