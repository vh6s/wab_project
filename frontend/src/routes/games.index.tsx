import { useState, useEffect, useCallback } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { DiceIcon, SearchIcon } from '../components/icons'
import { api, ApiError } from '../lib/api'
import type { Game, UserCollectionResponse } from '../types/api'

export const Route = createFileRoute('/games/')({ component: GamesIndexPage })

function GamesIndexPage() {
  const { isAuthenticated } = useAuth()
  const [games, setGames] = useState<Game[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Personal collection filter tabs
  const [filterTab, setFilterTab] = useState<'all' | 'owned' | 'favorites' | 'wishlist'>('all')
  const [userCollection, setUserCollection] = useState<{
    owned: Set<string>
    favorites: Set<string>
    wishlist: Set<string>
  }>({
    owned: new Set(),
    favorites: new Set(),
    wishlist: new Set(),
  })

  const fetchGames = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const response = await api.get<{ total?: number; games?: Game[] } | Game[]>('/games', {
        search: search.trim() || undefined,
      })

      const items = Array.isArray(response) ? response : (response?.games ?? [])
      setGames(items)

      // Fetch user collection if authenticated
      if (isAuthenticated) {
        try {
          const colRes = await api.get<UserCollectionResponse>('/collection')
          const owned = new Set<string>()
          const favorites = new Set<string>()
          const wishlist = new Set<string>()

          for (const item of colRes.items) {
            if (item.isOwned) owned.add(item.gameId)
            if (item.isFavorite) favorites.add(item.gameId)
            if (item.inWishlist) wishlist.add(item.gameId)
          }

          setUserCollection({ owned, favorites, wishlist })
        } catch {
          // ignore collection fetch failure
        }
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('Nepodařilo se načíst katalog her. Zkontrolujte připojení k síti.')
      }
      setGames([])
    } finally {
      setLoading(false)
    }
  }, [search, isAuthenticated])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchGames()
    }, 250)
    return () => clearTimeout(timer)
  }, [fetchGames])

  // Filter games based on personal collection tab
  const displayedGames = games.filter((game) => {
    if (filterTab === 'owned') return userCollection.owned.has(game.id)
    if (filterTab === 'favorites') return userCollection.favorites.has(game.id)
    if (filterTab === 'wishlist') return userCollection.wishlist.has(game.id)
    return true
  })

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <DiceIcon className="h-4 w-4" />
            Katalog deskových her
          </div>
          <h1 className="text-3xl font-black text-white mt-1">Databáze her</h1>
          <p className="text-sm text-slate-400 mt-1">
            Procházejte katalog, objevujte nové hry a prohlížejte si statistiky jednotlivých titulů.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Hledat hru podle názvu či popisu..."
            className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900 pl-9 pr-4 text-xs text-slate-200 placeholder-slate-400 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>
      </div>

      {/* Collection & Catalog Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-4">
        <button
          type="button"
          onClick={() => setFilterTab('all')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
            filterTab === 'all'
              ? 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20'
              : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          Všechny hry ({games.length})
        </button>

        {isAuthenticated && (
          <>
            <button
              type="button"
              onClick={() => setFilterTab('owned')}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                filterTab === 'owned'
                  ? 'bg-emerald-500 text-slate-950 font-bold shadow-md shadow-emerald-500/20'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span>📦</span>
              <span>Moje vlastněné ({userCollection.owned.size})</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterTab('favorites')}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                filterTab === 'favorites'
                  ? 'bg-rose-500 text-white font-bold shadow-md shadow-rose-500/20'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span>❤️</span>
              <span>Oblíbené ({userCollection.favorites.size})</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterTab('wishlist')}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                filterTab === 'wishlist'
                  ? 'bg-amber-400 text-slate-950 font-bold shadow-md shadow-amber-400/20'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span>🌟</span>
              <span>Chci hrát ({userCollection.wishlist.size})</span>
            </button>
          </>
        )}
      </div>

      {/* Error state */}
      {error && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-red-300 space-y-2">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={fetchGames}
            className="rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-500/30 transition-colors"
          >
            Zkusit znovu
          </button>
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-64 rounded-2xl border border-slate-800 bg-slate-900/40 p-6 animate-pulse space-y-4">
              <div className="h-5 w-24 bg-slate-800 rounded-full" />
              <div className="h-7 w-48 bg-slate-800 rounded" />
              <div className="h-16 w-full bg-slate-800 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && games.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-12 text-center space-y-3">
          <DiceIcon className="mx-auto h-12 w-12 text-slate-600" />
          <h3 className="text-base font-bold text-white">Nenalezena žádná hra</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {search
              ? `Žádná hra neodpovídá hledanému výrazu "${search}".`
              : 'V katalogu zatím nejsou k dispozici žádné hry.'}
          </p>
        </div>
      )}

      {/* Games Grid */}
      {!loading && !error && displayedGames.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {displayedGames.map((game) => (
            <div
              key={game.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm hover:border-amber-500/40 transition-all group"
            >
              <div>
                <div className="flex items-center justify-between text-xs mb-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="rounded-full bg-slate-800 px-2.5 py-1 text-slate-300 font-medium border border-slate-700">
                      {game.category || 'Bez kategorie'}
                    </span>
                    {userCollection.owned.has(game.id) && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-400 border border-emerald-500/30">
                        📦 Vlastním
                      </span>
                    )}
                    {userCollection.favorites.has(game.id) && (
                      <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-400 border border-rose-500/30">
                        ❤️
                      </span>
                    )}
                    {userCollection.wishlist.has(game.id) && (
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-400 border border-amber-500/30">
                        🌟
                      </span>
                    )}
                  </div>
                  {game.minAge && (
                    <span className="font-semibold text-amber-400">{game.minAge}+ let</span>
                  )}
                </div>

                <Link
                  to="/games/$gameId"
                  params={{ gameId: game.id }}
                  className="block text-xl font-bold text-white group-hover:text-amber-400 transition-colors"
                >
                  {game.title}
                </Link>
                <p className="mt-2 text-xs text-slate-400 leading-relaxed line-clamp-3">
                  {game.description || 'Bez popisu.'}
                </p>

                <div className="mt-4 flex items-center gap-4 text-xs text-slate-400 border-t border-slate-800/80 pt-3">
                  <span>👥 {game.minPlayers} - {game.maxPlayers} hráčů</span>
                  {game.playTimeMinutes && <span>⏱️ ~{game.playTimeMinutes} min</span>}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between gap-2">
                <Link
                  to="/games/$gameId"
                  params={{ gameId: game.id }}
                  className="flex-1 text-center rounded-xl bg-slate-800 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
                >
                  Detail hry
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

