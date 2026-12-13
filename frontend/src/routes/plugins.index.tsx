import { useState, useEffect } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Plugin, PluginsListResponse } from '../types/plugin'
import type { Game } from '../types/api'
import { SearchIcon, PlusCircleIcon, DiceIcon, SwordsIcon } from '../components/icons'

export const Route = createFileRoute('/plugins/')({
  validateSearch: (search: Record<string, unknown>): { submitted?: string } => ({
    submitted: typeof search.submitted === 'string' ? search.submitted : undefined,
  }),
  component: PluginsCatalogPage,
})

function PluginsCatalogPage() {
  const { submitted } = Route.useSearch()
  const [showSubmittedAlert, setShowSubmittedAlert] = useState<boolean>(submitted === 'true')
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [games, setGames] = useState<Game[]>([])
  const [selectedGameId, setSelectedGameId] = useState<string>('')
  const [search, setSearch] = useState<string>('')
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true)
        setError(null)

        const [pluginsRes, gamesRes] = await Promise.all([
          api.get<PluginsListResponse>('/plugins', {
            gameId: selectedGameId || undefined,
            search: search || undefined,
          }),
          api.get<{ total?: number; games?: Game[] } | Game[]>('/games'),
        ])

        setPlugins(pluginsRes.plugins || [])
        const gameItems = Array.isArray(gamesRes) ? gamesRes : (gamesRes?.games ?? [])
        setGames(gameItems)
      } catch (err) {
        if (err instanceof ApiError) {
          setError(err.message)
        } else {
          setError('Nepodařilo se načíst herní pluginy. Zkontrolujte prosím připojení k síti.')
        }
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [selectedGameId, search])

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Katalog herních pluginů</h1>
          <p className="text-sm text-slate-300">
            Interaktivní počítadla bodů, kostky a herní pomocníci pro vaše deskové hry.
          </p>
        </div>

        <Link
          to="/plugins/new"
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
        >
          <PlusCircleIcon className="h-4 w-4" />
          <span>Vytvořit herní plugin</span>
        </Link>
      </div>

      {/* Submission Success Alert */}
      {showSubmittedAlert && (
        <div
          role="alert"
          className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-emerald-200 flex items-center justify-between gap-3 shadow-lg animate-in fade-in"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 font-bold">
              ✓
            </span>
            <div>
              <p className="font-bold text-white text-sm">Herní plugin byl úspěšně odeslán!</p>
              <p className="text-xs text-emerald-300">
                Plugin nyní čeká na schválení administrátorem. Jakmile bude schválen, zobrazí se zde v katalogu a bude dostupný všem hráčům.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowSubmittedAlert(false)}
            aria-label="Zavřít oznámení"
            className="rounded-lg p-1.5 text-emerald-300 hover:text-white hover:bg-emerald-500/20 transition-colors"
          >
            ✕
          </button>
        </div>
      )}

      {/* Search & Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="relative sm:col-span-2">
          <label htmlFor="plugins-search" className="sr-only">
            Hledat herní plugin
          </label>
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="plugins-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Hledat herní plugin podle názvu nebo popisu..."
            className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-400 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="plugins-game-filter" className="sr-only">
            Filtrovat podle deskové hry
          </label>
          <select
            id="plugins-game-filter"
            value={selectedGameId}
            onChange={(e) => setSelectedGameId(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
          >
            <option value="">Všechny deskové hry</option>
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm font-semibold text-rose-200">
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 rounded-2xl border border-slate-800 bg-slate-900 animate-pulse" />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && plugins.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center space-y-3">
          <h2 className="text-lg font-bold text-white">Žádný herní plugin nebyl nalezen</h2>
          <p className="text-sm text-slate-300 max-w-md mx-auto">
            {selectedGameId
              ? 'Pro vybranou hru zatím nebyl vytvořen žádný herní plugin. Můžete přidat první!'
              : 'Zadanému vyhledávání neodpovídá žádný herní plugin.'}
          </p>
          <div className="pt-2">
            <Link
              to="/plugins/new"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              <PlusCircleIcon className="h-4 w-4" />
              <span>Vytvořit herní plugin</span>
            </Link>
          </div>
        </div>
      )}

      {/* Plugins Grid */}
      {!loading && plugins.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {plugins.map((plugin) => (
            <article
              key={plugin.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900 p-6 hover:border-amber-500/60 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1 font-semibold text-amber-400">
                    <DiceIcon className="h-3.5 w-3.5" />
                    <span>{plugin.game?.title || 'Desková hra'}</span>
                  </span>
                  <span className="text-slate-400">
                    Autor: <strong className="text-slate-200">{plugin.author?.username || 'Hráč'}</strong>
                  </span>
                </div>

                <h2 className="text-xl font-bold text-white">{plugin.name}</h2>

                <p className="text-sm text-slate-300 line-clamp-3 leading-relaxed">
                  {plugin.description || 'Bez podrobného popisu.'}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-800 grid grid-cols-2 gap-2.5">
                <Link
                  to="/plugins/$pluginId"
                  params={{ pluginId: plugin.id }}
                  className="flex items-center justify-center rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 transition-colors"
                >
                  Vyzkoušet
                </Link>

                <Link
                  to="/sessions/new"
                  search={{ gameId: plugin.gameId, pluginId: plugin.id }}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                >
                  <SwordsIcon className="h-4 w-4" />
                  <span>Hrát u stolu</span>
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
