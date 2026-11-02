import { useState, useEffect, useCallback } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { DiceIcon, PlusCircleIcon } from '../components/icons'
import { GameCatalogCard } from '../components/games/GameCatalogCard'
import {
  GameCatalogFilters,
  type CollectionFilterTab,
  type GameSubdomainFilter,
  type GameSortOption,
} from '../components/games/GameCatalogFilters'
import { api, ApiError } from '../lib/api'
import type { Game, GamesListResponse, UserCollectionResponse } from '../types/api'

export const Route = createFileRoute('/games/')({ component: GamesIndexPage })

const PAGE_SIZE = 24

function GamesIndexPage() {
  const { isAuthenticated } = useAuth()
  const [games, setGames] = useState<Game[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [subdomain, setSubdomain] = useState<GameSubdomainFilter>('ALL')
  const [sort, setSort] = useState<GameSortOption>('rank')
  const [expansionFilter, setExpansionFilter] = useState<'false' | 'all' | 'true'>('false')
  const [filterTab, setFilterTab] = useState<CollectionFilterTab>('all')

  const [userCollection, setUserCollection] = useState<{
    owned: Set<string>
    favorites: Set<string>
    wishlist: Set<string>
  }>({
    owned: new Set(),
    favorites: new Set(),
    wishlist: new Set(),
  })

  // Load user's collection sets
  useEffect(() => {
    if (!isAuthenticated) {
      setUserCollection({ owned: new Set(), favorites: new Set(), wishlist: new Set() })
      return
    }
    api
      .get<UserCollectionResponse>('/collection')
      .then((colRes) => {
        const owned = new Set<string>()
        const favorites = new Set<string>()
        const wishlist = new Set<string>()
        for (const item of colRes.items) {
          if (item.isOwned) owned.add(item.gameId)
          if (item.isFavorite) favorites.add(item.gameId)
          if (item.inWishlist) wishlist.add(item.gameId)
        }
        setUserCollection({ owned, favorites, wishlist })
      })
      .catch(() => {})
  }, [isAuthenticated])

  const fetchGames = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      let idsParam: string | undefined
      if (filterTab === 'owned') {
        const arr = Array.from(userCollection.owned)
        if (arr.length === 0) {
          setGames([])
          setTotal(0)
          setTotalPages(1)
          setLoading(false)
          return
        }
        idsParam = arr.join(',')
      } else if (filterTab === 'favorites') {
        const arr = Array.from(userCollection.favorites)
        if (arr.length === 0) {
          setGames([])
          setTotal(0)
          setTotalPages(1)
          setLoading(false)
          return
        }
        idsParam = arr.join(',')
      } else if (filterTab === 'wishlist') {
        const arr = Array.from(userCollection.wishlist)
        if (arr.length === 0) {
          setGames([])
          setTotal(0)
          setTotalPages(1)
          setLoading(false)
          return
        }
        idsParam = arr.join(',')
      }

      const response = await api.get<GamesListResponse | Game[]>('/games', {
        search: search.trim() || undefined,
        subdomain: subdomain !== 'ALL' ? subdomain : undefined,
        isExpansion: expansionFilter !== 'all' ? expansionFilter : undefined,
        sort,
        page,
        limit: PAGE_SIZE,
        ids: idsParam,
      })

      if (Array.isArray(response)) {
        setGames(response)
        setTotal(response.length)
        setTotalPages(1)
      } else {
        setGames(response.games ?? [])
        setTotal(response.total ?? 0)
        setTotalPages(response.totalPages ?? 1)
      }
    } catch (err: unknown) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Nepodařilo se načíst katalog her. Zkontrolujte prosím připojení k síti.'
      )
      setGames([])
    } finally {
      setLoading(false)
    }
  }, [search, subdomain, expansionFilter, sort, page, filterTab, userCollection])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchGames()
    }, 200)
    return () => clearTimeout(timer)
  }, [fetchGames])

  const hasActiveFilters =
    Boolean(search.trim()) ||
    subdomain !== 'ALL' ||
    expansionFilter !== 'false' ||
    sort !== 'rank' ||
    filterTab !== 'all'

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Katalog deskových her</h1>
            {total > 0 && (
              <span className="rounded-xl bg-amber-500/15 border border-amber-500/30 px-3 py-1 text-xs font-extrabold text-amber-400">
                {total.toLocaleString('cs-CZ')} her
              </span>
            )}
          </div>
          <p className="text-sm text-slate-300">
            Prohlížejte světový žebříček, hodnocení hráčů, statistiky, herní pluginy a osobní sbírku.
          </p>
        </div>

        {isAuthenticated && (
          <Link
            to="/games/new"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors self-start sm:self-auto"
          >
            <PlusCircleIcon className="h-4 w-4" />
            <span>Přidat deskovou hru</span>
          </Link>
        )}
      </div>

      {/* Filters & Search */}
      <GameCatalogFilters
        search={search}
        onSearchChange={(val) => {
          setSearch(val)
          setPage(1)
        }}
        subdomain={subdomain}
        onSubdomainChange={(val) => {
          setSubdomain(val)
          setPage(1)
        }}
        sort={sort}
        onSortChange={(val) => {
          setSort(val)
          setPage(1)
        }}
        expansionFilter={expansionFilter}
        onExpansionFilterChange={(val) => {
          setExpansionFilter(val)
          setPage(1)
        }}
        filterTab={filterTab}
        onFilterTabChange={(val) => {
          setFilterTab(val)
          setPage(1)
        }}
        isAuthenticated={isAuthenticated}
        totalCount={total}
        counts={{
          owned: userCollection.owned.size,
          favorites: userCollection.favorites.size,
          wishlist: userCollection.wishlist.size,
        }}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={() => {
          setSearch('')
          setSubdomain('ALL')
          setSort('rank')
          setExpansionFilter('false')
          setFilterTab('all')
          setPage(1)
        }}
      />

      {/* Error State */}
      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-5 text-rose-200 space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={fetchGames}
            className="rounded-lg bg-rose-500/20 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500/30 transition-colors"
          >
            Zkusit znovu
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-72 rounded-2xl border border-slate-800 bg-[#0d111a] animate-pulse" />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && games.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-[#0d111a] p-10 text-center space-y-3">
          <DiceIcon className="mx-auto h-10 w-10 text-slate-500" />
          <h2 className="text-lg font-bold text-white">Žádná hra nebyla nalezena</h2>
          <p className="text-sm text-slate-300 max-w-md mx-auto">
            {search
              ? `Hledanému výrazu „${search}“ neodpovídá žádná hra.`
              : 'Zvoleným filtrům neodpovídá žádná desková hra.'}
          </p>
        </div>
      )}

      {/* Games Grid */}
      {!loading && !error && games.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {games.map((game) => (
              <GameCatalogCard
                key={game.id}
                game={game}
                isOwned={userCollection.owned.has(game.id)}
                isFavorite={userCollection.favorites.has(game.id)}
                inWishlist={userCollection.wishlist.has(game.id)}
              />
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <nav
              aria-label="Stránkování katalogu her"
              className="flex flex-col lg:flex-row items-center justify-between gap-4 rounded-2xl border border-slate-800/80 bg-[#0d111a] px-5 py-4"
            >
              <span className="text-xs font-semibold text-slate-400">
                Strana <strong className="text-white font-bold">{page.toLocaleString('cs-CZ')}</strong> z{' '}
                <strong className="text-white font-bold">{totalPages.toLocaleString('cs-CZ')}</strong>{' '}
                <span className="text-slate-500">({total.toLocaleString('cs-CZ')} položek)</span>
              </span>

              <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs font-semibold">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage(1)}
                  title="Přejít na první stranu"
                  className="rounded-xl border border-slate-800 bg-[#121723] px-3 py-1.5 text-slate-400 hover:border-slate-700 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  « První
                </button>

                <button
                  type="button"
                  disabled={page <= 2}
                  onClick={() => setPage((p) => Math.max(1, p - 2))}
                  title="Přeskočit o 2 stránky dozadu"
                  className="rounded-xl border border-slate-800 bg-[#121723] px-2.5 py-1.5 text-slate-300 hover:border-slate-700 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  −2
                </button>

                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  title="Předchozí strana"
                  className="rounded-xl border border-slate-800 bg-[#121723] px-3 py-1.5 text-slate-200 hover:border-slate-700 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  ‹ Předchozí
                </button>

                {/* Page number buttons: page - 2, page - 1, current, page + 1, page + 2 */}
                <div className="flex items-center gap-1 mx-1">
                  {[-2, -1, 0, 1, 2].map((delta) => {
                    const targetPage = page + delta
                    if (targetPage < 1 || targetPage > totalPages) return null
                    const isCurrent = delta === 0

                    return (
                      <button
                        key={targetPage}
                        type="button"
                        aria-current={isCurrent ? 'page' : undefined}
                        onClick={() => setPage(targetPage)}
                        className={`min-w-[36px] h-8 rounded-xl px-2.5 text-xs font-bold transition-all ${
                          isCurrent
                            ? 'bg-amber-500 text-slate-950 shadow-md scale-105'
                            : 'border border-slate-800 bg-[#121723] text-slate-300 hover:border-slate-700 hover:text-white'
                        }`}
                      >
                        {targetPage.toLocaleString('cs-CZ')}
                      </button>
                    )
                  })}
                </div>

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  title="Další strana"
                  className="rounded-xl border border-slate-800 bg-[#121723] px-3 py-1.5 text-slate-200 hover:border-slate-700 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  Další ›
                </button>

                <button
                  type="button"
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 2))}
                  title="Přeskočit o 2 stránky dopředu"
                  className="rounded-xl border border-slate-800 bg-[#121723] px-2.5 py-1.5 text-slate-300 hover:border-slate-700 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  +2
                </button>

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage(totalPages)}
                  title="Přejít na poslední stranu"
                  className="rounded-xl border border-slate-800 bg-[#121723] px-3 py-1.5 text-slate-400 hover:border-slate-700 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                >
                  Poslední »
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  )
}
