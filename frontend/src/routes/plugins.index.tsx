import { useState, useEffect } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Plugin, PluginsListResponse } from '../types/plugin'
import type { Game } from '../types/api'
import { useAuth } from '../context/AuthContext'
import { SearchIcon, PlusCircleIcon, DiceIcon, SwordsIcon } from '../components/icons'

export const Route = createFileRoute('/plugins/')({
  component: PluginsCatalogPage,
})

function PluginsCatalogPage() {
  const { isAuthenticated } = useAuth()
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
          setError('Nepodařilo se načíst herní pluginy. Zkontrolujte prosím připojení k síti a zkuste to znovu.')
        }
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [selectedGameId, search])

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-800 pb-8">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <span>🧩</span>
            <span>Komunitní herní rozšíření</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white mt-1">
            Katalog herních pluginů
          </h1>
          <p className="text-sm text-slate-300 mt-2 max-w-2xl leading-relaxed">
            Objevte na míru přizpůsobená herní rozhraní, počítadla surovin a digitální desky pro vaše
            oblíbené deskové hry. Můžete je použít při živém hraní u stolu i během online partií.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/plugins/new"
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:from-amber-400 hover:to-amber-500 transition-all active:scale-95 whitespace-nowrap"
          >
            <PlusCircleIcon className="h-4 w-4" />
            <span>Vytvořit vlastní plugin</span>
          </Link>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Search */}
        <div className="relative sm:col-span-2">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Hledat plugin podle názvu, popisu nebo herních prvků..."
            className="h-11 w-full rounded-xl border border-slate-700 bg-slate-900 pl-10 pr-4 text-xs text-slate-200 placeholder-slate-400 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>

        {/* Game Filter */}
        <div>
          <select
            value={selectedGameId}
            onChange={(e) => setSelectedGameId(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs text-slate-200 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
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

      {/* Error Notice */}
      {error && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-medium text-rose-300">
          {error}
        </div>
      )}

      {/* Loading Skeletons */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-3xl bg-slate-800/40 animate-pulse border border-slate-800" />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && plugins.length === 0 && (
        <div className="rounded-3xl border border-slate-800 bg-slate-900/40 p-12 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800 text-3xl">
            🧩
          </div>
          <h3 className="text-base font-bold text-white">Nebyly nalezeny žádné herní pluginy</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {selectedGameId
              ? 'Pro vybranou deskovou hru zatím není k dispozici žádné komunitní rozšíření. Můžete být první, kdo ho vytvoří!'
              : 'Aktuálním kritériím neodpovídají žádné herní doplňky. Zkuste změnit vyhledávání nebo vytvořte nový plugin.'}
          </p>
          <div className="pt-2">
            <Link
              to="/plugins/new"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              <PlusCircleIcon className="h-4 w-4" />
              <span>Vytvořit první plugin</span>
            </Link>
          </div>
        </div>
      )}

      {/* Plugins Grid */}
      {!loading && plugins.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plugins.map((plugin) => {
            const widgetsCount = plugin.uiSchema?.widgets?.length ?? 0
            const widgetTypes = Array.from(
              new Set(plugin.uiSchema?.widgets?.map((w) => w.type) ?? [])
            )

            return (
              <div
                key={plugin.id}
                className="group flex flex-col justify-between rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm transition-all hover:border-amber-500/40 hover:bg-slate-900/90 hover:shadow-xl hover:shadow-amber-500/5"
              >
                <div className="space-y-4">
                  {/* Top Game Badge & Version */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-400 border border-indigo-500/20">
                      <DiceIcon className="h-3 w-3" />
                      <span className="truncate max-w-[150px]">{plugin.game?.title || 'Univerzální hra'}</span>
                    </span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-mono text-slate-400 border border-slate-700">
                      v{plugin.version}
                    </span>
                  </div>

                  {/* Plugin Name & Description */}
                  <div>
                    <h3 className="text-lg font-bold text-white group-hover:text-amber-400 transition-colors">
                      {plugin.name}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-300 line-clamp-3 leading-relaxed">
                      {plugin.description || 'Pro toto rozšíření zatím nebyl zadán bližší popis.'}
                    </p>
                  </div>

                  {/* Widgets summary tags */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-2">
                    <span className="rounded-lg bg-slate-800/80 px-2 py-1 text-[10px] font-semibold text-slate-300 border border-slate-700/60">
                      {widgetsCount} {widgetsCount === 1 ? 'herní prvek' : widgetsCount < 5 ? 'herní prvky' : 'herních prvků'}
                    </span>
                    {widgetTypes.map((type) => (
                      <span
                        key={type}
                        className="rounded-lg bg-amber-500/10 px-2 py-1 text-[10px] font-medium text-amber-300 border border-amber-500/20 uppercase"
                      >
                        {type === 'counter'
                          ? 'Suroviny'
                          : type === 'dice_roller'
                          ? 'Kostky'
                          : type === 'timer'
                          ? 'Časomíra'
                          : type === 'track'
                          ? 'Stupnice'
                          : type === 'score_table'
                          ? 'Skóre'
                          : 'Pravidla'}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Footer Author & Action buttons */}
                <div className="mt-6 border-t border-slate-800/80 pt-4 space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <div className="flex items-center gap-2">
                      {plugin.author?.avatarUrl ? (
                        <img
                          src={plugin.author.avatarUrl}
                          alt=""
                          className="h-5 w-5 rounded-full"
                        />
                      ) : (
                        <span className="h-5 w-5 rounded-full bg-slate-700 flex items-center justify-center text-[10px] text-white">
                          👤
                        </span>
                      )}
                      <span className="font-medium text-slate-300">{plugin.author?.username || 'Komunita'}</span>
                    </div>

                    {plugin._count?.sessions !== undefined && (
                      <span className="text-[11px] text-slate-400">
                        {plugin._count.sessions} odehraných her
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Link
                      to="/plugins/$pluginId"
                      params={{ pluginId: plugin.id }}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-800 border border-slate-700 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition-colors"
                    >
                      <span>🧪</span>
                      <span>Vyzkoušet</span>
                    </Link>

                    <Link
                      to="/sessions/new"
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors shadow-sm"
                    >
                      <SwordsIcon className="h-3.5 w-3.5" />
                      <span>Hrát u stolu</span>
                    </Link>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

