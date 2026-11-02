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
        setError('Nepodařilo se načíst katalog her. Zkontrolujte prosím připojení k síti.')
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

  const displayedGames = games.filter((game) => {
    if (filterTab === 'owned') return userCollection.owned.has(game.id)
    if (filterTab === 'favorites') return userCollection.favorites.has(game.id)
    if (filterTab === 'wishlist') return userCollection.wishlist.has(game.id)
    return true
  })

  const tabs: Array<{ id: 'all' | 'owned' | 'favorites' | 'wishlist'; label: string; count: number; authOnly?: boolean }> = [
    { id: 'all', label: 'Všechny hry', count: games.length },
    { id: 'owned', label: 'Moje vlastněné', count: userCollection.owned.size, authOnly: true },
    { id: 'favorites', label: 'Oblíbené', count: userCollection.favorites.size, authOnly: true },
    { id: 'wishlist', label: 'Chci hrát', count: userCollection.wishlist.size, authOnly: true },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Katalog deskových her</h1>
          <p className="text-sm text-slate-300">
            Vyberte si hru pro zobrazení pravidel, statistik, sbírky a herních pluginů.
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <label htmlFor="games-search" className="sr-only">
            Hledat deskovou hru
          </label>
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="games-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Hledat hru podle názvu..."
            className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-400 focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtr her podle sbírky">
        {tabs
          .filter((t) => !t.authOnly || isAuthenticated)
          .map((t) => {
            const isActive = filterTab === t.id
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setFilterTab(t.id)}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {t.label} ({t.count})
              </button>
            )
          })}
      </div>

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
            <div key={n} className="h-56 rounded-2xl border border-slate-800 bg-slate-900 p-6 animate-pulse" />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && displayedGames.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center space-y-3">
          <DiceIcon className="mx-auto h-10 w-10 text-slate-500" />
          <h2 className="text-lg font-bold text-white">Žádná hra nebyla nalezena</h2>
          <p className="text-sm text-slate-300 max-w-md mx-auto">
            {search
              ? `Hledanému výrazu „${search}“ neodpovídá žádná hra.`
              : 'V této kategorii zatím nemáte žádné deskové hry.'}
          </p>
        </div>
      )}

      {/* Games Grid */}
      {!loading && !error && displayedGames.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {displayedGames.map((game) => (
            <Link
              key={game.id}
              to="/games/$gameId"
              params={{ gameId: game.id }}
              className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900 p-6 hover:border-amber-500/60 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="rounded-lg bg-slate-800 px-2.5 py-1 font-medium text-slate-300">
                    {game.category || 'Desková hra'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {userCollection.owned.has(game.id) && (
                      <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-emerald-300 font-semibold">
                        Vlastním
                      </span>
                    )}
                    {userCollection.favorites.has(game.id) && (
                      <span className="rounded-lg bg-rose-500/15 px-2 py-0.5 text-rose-300 font-semibold">
                        Oblíbená
                      </span>
                    )}
                  </div>
                </div>

                <h2 className="text-xl font-bold text-white group-hover:text-amber-400 transition-colors">
                  {game.title}
                </h2>

                <p className="text-sm text-slate-300 line-clamp-3 leading-relaxed">
                  {game.description || 'Bez podrobného popisu.'}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between text-sm text-slate-300">
                <div className="flex items-center gap-4">
                  <span>{game.minPlayers}–{game.maxPlayers} hráčů</span>
                  {game.playTimeMinutes && <span>~{game.playTimeMinutes} min</span>}
                </div>
                <span className="font-semibold text-amber-400 group-hover:underline">
                  Otevřít →
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
