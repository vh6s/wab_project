import { useState, useEffect, useCallback } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { DiceIcon, SwordsIcon, PuzzleIcon, PlusCircleIcon } from '../components/icons'
import { api, ApiError } from '../lib/api'
import type { Game, GameAnalytics, UserGameCollectionStatus } from '../types/api'
import { GameCollectionCard } from '../components/games/GameCollectionCard'
import { GameStatsSection } from '../components/games/GameStatsSection'

export const Route = createFileRoute('/games/$gameId')({
  component: GameDetailPage,
})

function GameDetailPage() {
  const { gameId } = Route.useParams()
  const { isAuthenticated } = useAuth()
  const [game, setGame] = useState<Game | null>(null)
  const [analytics, setAnalytics] = useState<GameAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [collectionStatus, setCollectionStatus] = useState<UserGameCollectionStatus | null>(null)
  const [updatingCollection, setUpdatingCollection] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const gameRes = await api.get<{ game: Game }>(`/games/${gameId}`)
      setGame(gameRes.game)

      api.get<GameAnalytics>(`/games/${gameId}/statistics`).then(setAnalytics).catch(() => {})

      if (isAuthenticated) {
        api
          .get<{ status: UserGameCollectionStatus }>(`/collection/games/${gameId}`)
          .then((colRes) => setCollectionStatus(colRes.status))
          .catch(() => {})
      }
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Nepodařilo se načíst detail hry. Zkontrolujte prosím připojení.')
    } finally {
      setLoading(false)
    }
  }, [gameId, isAuthenticated])

  useEffect(() => {
    loadData()
  }, [loadData])

  const updateCollectionField = async (patch: Partial<UserGameCollectionStatus>) => {
    if (!collectionStatus || updatingCollection) return
    const prev = collectionStatus
    setCollectionStatus({ ...collectionStatus, ...patch })
    setUpdatingCollection(true)
    try {
      await api.put(`/collection/games/${gameId}`, patch)
    } catch {
      setCollectionStatus(prev)
    } finally {
      setUpdatingCollection(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
        <div className="h-8 w-40 bg-slate-800 rounded animate-pulse" />
        <div className="h-64 bg-slate-900 rounded-2xl border border-slate-800 animate-pulse" />
      </div>
    )
  }

  if (error || !game) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <DiceIcon className="mx-auto h-12 w-12 text-slate-500" />
        <h1 className="text-2xl font-bold text-white">Hra nebyla nalezena</h1>
        <p className="text-sm text-slate-300">{error || 'Požadovaná hra v katalogu neexistuje.'}</p>
        <Link to="/games" className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400">
          ← Zpět do katalogu her
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link to="/games" className="text-sm font-semibold text-slate-300 hover:text-amber-400 transition-colors">
          ← Zpět do katalogu her
        </Link>
        <Link
          to="/sessions/new"
          search={{ gameId: game.id }}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
        >
          <PlusCircleIcon className="h-4 w-4" />
          <span>Založit stůl pro tuto hru</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <section className="rounded-2xl border border-slate-800 bg-[#0d111a] overflow-hidden">
            {game.imageUrl && (
              <div className="relative h-56 sm:h-64 w-full overflow-hidden border-b border-slate-800">
                <img src={game.imageUrl} alt={game.title} className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d111a] via-[#0d111a]/40 to-transparent" />
              </div>
            )}

            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {game.bggRank && game.bggRank > 0 && (
                  <span className="rounded-lg bg-amber-500 px-3 py-1 font-black text-slate-950">
                    Světové pořadí #{game.bggRank.toLocaleString('cs-CZ')}
                  </span>
                )}
                <span className="rounded-lg bg-slate-800 px-3 py-1 font-semibold text-slate-200">
                  {game.category || 'Desková hra'}
                </span>
                {game.yearPublished && game.yearPublished > 0 && (
                  <span className="rounded-lg border border-slate-800 bg-[#121723] px-3 py-1 font-semibold text-slate-300">
                    Rok vydání: {game.yearPublished}
                  </span>
                )}
                {game.minAge && (
                  <span className="rounded-lg bg-amber-500/15 px-3 py-1 font-semibold text-amber-300">
                    Doporučený věk {game.minAge}+ let
                  </span>
                )}
                {game.isExpansion && (
                  <span className="rounded-lg bg-purple-500/15 border border-purple-500/30 px-3 py-1 font-semibold text-purple-300">
                    Rozšíření
                  </span>
                )}
              </div>

              <div className="space-y-3">
                <h1 className="text-3xl sm:text-4xl font-extrabold text-white">{game.title}</h1>
                <p className="text-base text-slate-200 leading-relaxed">
                  {game.description || 'Pro tuto hru zatím nebyl vložen podrobný popis.'}
                </p>
              </div>

              {/* International Rankings & Rating Metrics */}
              {(game.averageRating || game.usersRated) && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-2xl border border-slate-800/80 bg-[#121723] p-4">
                  <div>
                    <span className="text-xs text-slate-400">Průměrné hodnocení</span>
                    <p className="mt-1 text-lg font-extrabold text-amber-400">
                      {game.averageRating ? `★ ${game.averageRating.toFixed(2)} / 10` : '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400">Vážený průměr</span>
                    <p className="mt-1 text-lg font-bold text-white">
                      {game.bayesAverage ? game.bayesAverage.toFixed(2) : '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400">Počet hodnocení</span>
                    <p className="mt-1 text-lg font-bold text-white">
                      {(game.usersRated ?? 0).toLocaleString('cs-CZ')}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400">Celkové umístění</span>
                    <p className="mt-1 text-lg font-bold text-emerald-400">
                      {game.bggRank ? `#${game.bggRank.toLocaleString('cs-CZ')}` : 'Nezařazeno'}
                    </p>
                  </div>
                </div>
              )}

              {/* Subdomain Rankings */}
              {(game.strategyGamesRank ||
                game.familyGamesRank ||
                game.partyGamesRank ||
                game.thematicRank ||
                game.wargamesRank ||
                game.abstractsRank ||
                game.cgsRank ||
                game.childrensGamesRank) && (
                <div className="flex flex-wrap items-center gap-2">
                  {game.strategyGamesRank && (
                    <span className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300">
                      Strategické hry: <strong className="text-amber-400">#{game.strategyGamesRank}</strong>
                    </span>
                  )}
                  {game.familyGamesRank && (
                    <span className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300">
                      Rodinné hry: <strong className="text-amber-400">#{game.familyGamesRank}</strong>
                    </span>
                  )}
                  {game.partyGamesRank && (
                    <span className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300">
                      Párty hry: <strong className="text-amber-400">#{game.partyGamesRank}</strong>
                    </span>
                  )}
                  {game.thematicRank && (
                    <span className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300">
                      Tematické hry: <strong className="text-amber-400">#{game.thematicRank}</strong>
                    </span>
                  )}
                  {game.wargamesRank && (
                    <span className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300">
                      Válečné hry: <strong className="text-amber-400">#{game.wargamesRank}</strong>
                    </span>
                  )}
                  {game.abstractsRank && (
                    <span className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300">
                      Abstraktní hry: <strong className="text-amber-400">#{game.abstractsRank}</strong>
                    </span>
                  )}
                  {game.cgsRank && (
                    <span className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300">
                      Sběratelské hry: <strong className="text-amber-400">#{game.cgsRank}</strong>
                    </span>
                  )}
                  {game.childrensGamesRank && (
                    <span className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300">
                      Dětské hry: <strong className="text-amber-400">#{game.childrensGamesRank}</strong>
                    </span>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-slate-800 pt-6">
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <span className="text-xs text-slate-400">Počet hráčů</span>
                  <p className="mt-1 text-lg font-bold text-white">
                    {game.minPlayers === game.maxPlayers
                      ? `${game.minPlayers}`
                      : `${game.minPlayers}–${game.maxPlayers}`}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <span className="text-xs text-slate-400">Délka hry</span>
                  <p className="mt-1 text-lg font-bold text-white">
                    {game.playTimeMinutes ? `~${game.playTimeMinutes} min` : 'Neuvedeno'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <span className="text-xs text-slate-400">Odehráno partií u stolu</span>
                  <p className="mt-1 text-lg font-bold text-amber-400">
                    {analytics?.sessionMetrics.completedMatches ?? 0}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <span className="text-xs text-slate-400">Hráčů u stolu</span>
                  <p className="mt-1 text-lg font-bold text-white">
                    {analytics?.playerMetrics.uniquePlayersCount ?? 0}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {analytics && <GameStatsSection analytics={analytics} />}
        </div>

        <div className="space-y-6">
          <GameCollectionCard
            isAuthenticated={isAuthenticated}
            collectionStatus={collectionStatus}
            updatingCollection={updatingCollection}
            onToggleCollection={(field) => updateCollectionField({ [field]: !collectionStatus?.[field] })}
            onRatingChange={(r) => updateCollectionField({ rating: collectionStatus?.rating === r ? null : r })}
            onSaveNotes={(notes) => updateCollectionField({ notes })}
          />

          <section aria-labelledby="game-plugins-heading" className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="game-plugins-heading" className="text-base font-bold text-white flex items-center gap-2">
                <PuzzleIcon className="h-4 w-4 text-amber-400" />
                <span>Herní pluginy</span>
              </h2>
              <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-slate-300">
                {analytics?.game.approvedPluginsCount ?? 0}
              </span>
            </div>

            {analytics?.game.approvedPlugins && analytics.game.approvedPlugins.length > 0 ? (
              <div className="space-y-2.5">
                {analytics.game.approvedPlugins.map((plugin) => (
                  <Link
                    key={plugin.id}
                    to="/plugins/$pluginId"
                    params={{ pluginId: plugin.id }}
                    className="block rounded-xl border border-slate-800 bg-slate-950 p-3.5 hover:border-amber-500/60 transition-colors"
                  >
                    <p className="text-sm font-bold text-white">{plugin.name}</p>
                    {plugin.description && <p className="text-xs text-slate-300 mt-1 line-clamp-2">{plugin.description}</p>}
                    <span className="mt-2 inline-block text-xs font-semibold text-amber-400">Otevřít a vyzkoušet →</span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-300">Pro tuto hru zatím není k dispozici žádný herní plugin.</p>
            )}

            <div className="pt-2 border-t border-slate-800">
              <Link
                to="/plugins/new"
                search={{ gameId: game.id }}
                className="flex items-center justify-center gap-2 w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
              >
                <span>+ Vytvořit herní plugin pro tuto hru</span>
              </Link>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-3">
            <h2 className="text-base font-bold text-white">Chcete si zahrát?</h2>
            <p className="text-sm text-slate-300">Podívejte se na otevřené stoly nebo založte vlastní hru.</p>
            <Link to="/sessions" className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-800 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 transition-colors">
              <SwordsIcon className="h-4 w-4 text-amber-400" />
              <span>Zobrazit otevřené stoly</span>
            </Link>
          </section>
        </div>
      </div>
    </div>
  )
}
