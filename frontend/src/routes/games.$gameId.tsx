import { useState, useEffect, useCallback } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import {
  DiceIcon,
  SwordsIcon,
  TrophyIcon,
  PuzzleIcon,
  PlusCircleIcon,
} from '../components/icons'
import { api, ApiError } from '../lib/api'
import type { Game, GameAnalytics, UserGameCollectionStatus } from '../types/api'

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

  // Personal collection & favorites state
  const [collectionStatus, setCollectionStatus] = useState<UserGameCollectionStatus | null>(null)
  const [updatingCollection, setUpdatingCollection] = useState(false)
  const [showNotes, setShowNotes] = useState(false)
  const [notesInput, setNotesInput] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // 1. Fetch game basic details
      const gameRes = await api.get<{ game: Game }>(`/games/${gameId}`)
      setGame(gameRes.game)

      // 2. Fetch game analytics (if available)
      try {
        const statsRes = await api.get<GameAnalytics>(`/games/${gameId}/statistics`)
        setAnalytics(statsRes)
      } catch {
        // Analytics may be empty if no sessions played yet, ignore error
      }

      // 3. Fetch personal collection status if user is logged in
      if (isAuthenticated) {
        try {
          const colRes = await api.get<{ status: UserGameCollectionStatus }>(`/collection/games/${gameId}`)
          setCollectionStatus(colRes.status)
          setNotesInput(colRes.status.notes || '')
        } catch {
          // ignore if collection is uninitialized
        }
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('Nepodařilo se načíst detail hry. Zkontrolujte připojení.')
      }
    } finally {
      setLoading(false)
    }
  }, [gameId, isAuthenticated])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleToggleCollection = async (field: 'isOwned' | 'isFavorite' | 'inWishlist') => {
    if (!collectionStatus || updatingCollection) return
    const newValue = !collectionStatus[field]
    const nextStatus = { ...collectionStatus, [field]: newValue }
    setCollectionStatus(nextStatus)
    setUpdatingCollection(true)
    try {
      await api.put(`/collection/games/${gameId}`, { [field]: newValue })
    } catch {
      setCollectionStatus(collectionStatus)
    } finally {
      setUpdatingCollection(false)
    }
  }

  const handleRatingChange = async (rating: number) => {
    if (!collectionStatus || updatingCollection) return
    const newRating = collectionStatus.rating === rating ? null : rating
    const nextStatus = { ...collectionStatus, rating: newRating }
    setCollectionStatus(nextStatus)
    setUpdatingCollection(true)
    try {
      await api.put(`/collection/games/${gameId}`, { rating: newRating })
    } catch {
      setCollectionStatus(collectionStatus)
    } finally {
      setUpdatingCollection(false)
    }
  }

  const handleSaveNotes = async () => {
    if (!collectionStatus || updatingCollection) return
    setUpdatingCollection(true)
    try {
      await api.put(`/collection/games/${gameId}`, { notes: notesInput.trim() || null })
      setCollectionStatus({ ...collectionStatus, notes: notesInput.trim() || null })
      setShowNotes(false)
    } catch {
      // ignore
    } finally {
      setUpdatingCollection(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-8 w-32 bg-slate-800 rounded animate-pulse mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="h-64 bg-slate-900/60 rounded-3xl border border-slate-800 animate-pulse" />
            <div className="h-48 bg-slate-900/60 rounded-3xl border border-slate-800 animate-pulse" />
          </div>
          <div className="h-96 bg-slate-900/60 rounded-3xl border border-slate-800 animate-pulse" />
        </div>
      </div>
    )
  }

  if (error || !game) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 text-center space-y-4">
        <DiceIcon className="mx-auto h-16 w-16 text-slate-600" />
        <h1 className="text-2xl font-bold text-white">Hra nebyla nalezena</h1>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          {error || 'Požadovaná hra v databázi neexistuje nebo byla odstraněna.'}
        </p>
        <div>
          <Link
            to="/games"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            ← Zpět do katalogu her
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      {/* Back button & Breadcrumb */}
      <div className="flex items-center justify-between">
        <Link
          to="/games"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-amber-400 transition-colors"
        >
          <span>← Zpět do katalogu</span>
        </Link>

        <Link
          to="/sessions"
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-2 text-xs font-bold text-slate-950 shadow-md shadow-amber-500/20 hover:from-amber-400 hover:to-amber-500"
        >
          <PlusCircleIcon className="h-4 w-4" />
          <span>Vytvořit stůl pro tuto hru</span>
        </Link>
      </div>

      {/* Main Info Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-8 backdrop-blur-sm space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300 border border-slate-700">
                {game.category || 'Desková hra'}
              </span>
              {game.minAge && (
                <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-400 border border-amber-500/20">
                  Doporučený věk {game.minAge}+
                </span>
              )}
            </div>

            <div>
              <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                {game.title}
              </h1>
              <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
                {game.description || 'Pro tuto hru zatím nebyl vložen podrobný popis.'}
              </p>
            </div>

            {/* Quick Game Specs Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-slate-800 pt-6">
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/80 p-4">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Hráči</span>
                <p className="mt-1 text-lg font-bold text-white">
                  {game.minPlayers === game.maxPlayers
                    ? `${game.minPlayers} hráči`
                    : `${game.minPlayers} - ${game.maxPlayers} hráčů`}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/80 p-4">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Herní doba</span>
                <p className="mt-1 text-lg font-bold text-white">
                  {game.playTimeMinutes ? `~${game.playTimeMinutes} min` : 'Neuvedeno'}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/80 p-4">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Odehráno partií</span>
                <p className="mt-1 text-lg font-bold text-amber-400">
                  {analytics?.sessionMetrics.completedMatches ?? 0}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/80 p-4">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Hráčská komunita</span>
                <p className="mt-1 text-lg font-bold text-indigo-400">
                  {analytics?.playerMetrics.uniquePlayersCount ?? 0} hráčů
                </p>
              </div>
            </div>
          </div>

          {/* Analytics & Real-time Metrics Section */}
          {analytics && (
            <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-8 backdrop-blur-sm space-y-6">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                <TrophyIcon className="h-4 w-4" />
                Statistiky z reálně odehraných partií
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4">
                  <p className="text-xs text-slate-400">Průměrná reálná délka</p>
                  <p className="text-2xl font-bold text-white mt-1">
                    {analytics.playtimeMetrics.averageActualDurationMinutes
                      ? `${analytics.playtimeMetrics.averageActualDurationMinutes} min`
                      : 'Zatím nezaznamenáno'}
                  </p>
                  {analytics.playtimeMetrics.durationDifferencePercent !== null && (
                    <p className="text-[11px] text-slate-400 mt-1">
                      {analytics.playtimeMetrics.durationDifferencePercent > 0 ? '+' : ''}
                      {analytics.playtimeMetrics.durationDifferencePercent}% oproti údaji na krabici
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4">
                  <p className="text-xs text-slate-400">Celkový herní čas komunity</p>
                  <p className="text-2xl font-bold text-white mt-1">
                    {analytics.playtimeMetrics.totalPlaytimeHours} hodin
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {analytics.sessionMetrics.totalSessions} zaznamenaných stolů
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4">
                  <p className="text-xs text-slate-400">Průměrný počet hráčů</p>
                  <p className="text-2xl font-bold text-white mt-1">
                    {analytics.playerMetrics.averagePlayersPerSession || '—'}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    na jednu odehranou partii
                  </p>
                </div>
              </div>

              {/* Hall of Fame / Top Winners */}
              {analytics.hallOfFame && analytics.hallOfFame.length > 0 && (
                <div className="border-t border-slate-800 pt-6 space-y-4">
                  <h3 className="text-base font-bold text-white">Síň slávy (Nejúspěšnější hráči)</h3>
                  <div className="divide-y divide-slate-800/60">
                    {analytics.hallOfFame.map((winner, index) => (
                      <div key={winner.userId} className="py-3 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-3">
                          <span className={`flex h-6 w-6 items-center justify-center rounded-full font-bold ${
                            index === 0
                              ? 'bg-amber-500 text-slate-950'
                              : index === 1
                              ? 'bg-slate-300 text-slate-950'
                              : index === 2
                              ? 'bg-amber-700 text-white'
                              : 'bg-slate-800 text-slate-400'
                          }`}>
                            {index + 1}
                          </span>
                          <span className="font-semibold text-white">{winner.username}</span>
                        </div>
                        <div className="flex items-center gap-4 text-slate-400">
                          <span>{winner.matchesPlayed} partií</span>
                          <span className="font-bold text-amber-400">{winner.wins} výher</span>
                          <span className="text-emerald-400 font-semibold">({winner.winRatePercent}% winrate)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Action Box: Join / Create Session */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm space-y-4">
            <h3 className="text-base font-bold text-white">Zapojit se do hraní</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Chcete si tuto hru zahrát? Najděte otevřený stůl v lobby nebo vyzvěte své přátele.
            </p>
            <div className="pt-2">
              <Link
                to="/sessions"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-3 text-xs font-bold text-slate-950 hover:from-amber-400 hover:to-amber-500 transition-colors shadow-lg shadow-amber-500/20 active:scale-95"
              >
                <SwordsIcon className="h-4 w-4" />
                <span>Hledat stůl pro tuto hru</span>
              </Link>
            </div>
          </div>

          {/* Personal Collection, Favorites & Rating Widget */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>📦</span>
                <span>Moje sbírka & hodnocení</span>
              </h3>
              {updatingCollection && (
                <span className="text-[10px] text-amber-400 animate-pulse">Ukládání...</span>
              )}
            </div>

            {isAuthenticated ? (
              <div className="space-y-4">
                {/* 3 Interactive Action Toggles */}
                <div className="grid grid-cols-3 gap-2">
                  {/* Owned Toggle */}
                  <button
                    type="button"
                    onClick={() => handleToggleCollection('isOwned')}
                    disabled={updatingCollection}
                    className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl border text-xs font-semibold transition-all ${
                      collectionStatus?.isOwned
                        ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300 shadow-md shadow-emerald-500/10'
                        : 'border-slate-800 bg-slate-800/50 text-slate-400 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <span className="text-lg">📦</span>
                    <span className="whitespace-nowrap">{collectionStatus?.isOwned ? 'Vlastním' : 'Vlastním'}</span>
                  </button>

                  {/* Favorite Toggle */}
                  <button
                    type="button"
                    onClick={() => handleToggleCollection('isFavorite')}
                    disabled={updatingCollection}
                    className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl border text-xs font-semibold transition-all ${
                      collectionStatus?.isFavorite
                        ? 'border-rose-500/60 bg-rose-500/20 text-rose-300 shadow-md shadow-rose-500/10'
                        : 'border-slate-800 bg-slate-800/50 text-slate-400 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <span className="text-lg">{collectionStatus?.isFavorite ? '❤️' : '🤍'}</span>
                    <span className="whitespace-nowrap">{collectionStatus?.isFavorite ? 'Oblíbená' : 'Oblíbená'}</span>
                  </button>

                  {/* Wishlist Toggle */}
                  <button
                    type="button"
                    onClick={() => handleToggleCollection('inWishlist')}
                    disabled={updatingCollection}
                    className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl border text-xs font-semibold transition-all ${
                      collectionStatus?.inWishlist
                        ? 'border-amber-500/60 bg-amber-500/20 text-amber-300 shadow-md shadow-amber-500/10'
                        : 'border-slate-800 bg-slate-800/50 text-slate-400 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <span className="text-lg">🌟</span>
                    <span className="whitespace-nowrap">{collectionStatus?.inWishlist ? 'Chci hrát' : 'Chci hrát'}</span>
                  </button>
                </div>

                {/* Personal Rating (1-10) */}
                <div className="border-t border-slate-800/80 pt-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Moje hodnocení:</span>
                    <span className="font-bold text-amber-400">
                      {collectionStatus?.rating ? `${collectionStatus.rating} / 10 ⭐` : 'Zatím nehodnoceno'}
                    </span>
                  </div>

                  <div className="grid grid-cols-10 gap-1">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => handleRatingChange(num)}
                        className={`h-7 rounded-lg text-xs font-bold transition-all ${
                          collectionStatus?.rating && collectionStatus.rating >= num
                            ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                            : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Personal Notes */}
                <div className="border-t border-slate-800/80 pt-3">
                  {!showNotes && (
                    <button
                      type="button"
                      onClick={() => setShowNotes(true)}
                      className="text-xs text-slate-400 hover:text-amber-400 transition-colors flex items-center gap-1.5"
                    >
                      <span>📝</span>
                      <span>{collectionStatus?.notes ? 'Upravit poznámku' : '+ Přidat osobní poznámku'}</span>
                    </button>
                  )}

                  {showNotes && (
                    <div className="space-y-2 mt-2">
                      <textarea
                        value={notesInput}
                        onChange={(e) => setNotesInput(e.target.value)}
                        placeholder="Např. obalené karty, obsahuje rozšíření, koupeno 2024..."
                        rows={2}
                        className="w-full rounded-xl border border-slate-700 bg-slate-800 p-2.5 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                      />
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setShowNotes(false)}
                          className="px-2.5 py-1 text-xs text-slate-400 hover:text-white"
                        >
                          Zrušit
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveNotes}
                          className="px-3 py-1 text-xs font-bold bg-amber-500 text-slate-950 rounded-lg hover:bg-amber-400"
                        >
                          Uložit
                        </button>
                      </div>
                    </div>
                  )}

                  {!showNotes && collectionStatus?.notes && (
                    <p className="mt-1.5 text-xs text-slate-300 italic bg-slate-800/40 p-2.5 rounded-xl border border-slate-800">
                      "{collectionStatus.notes}"
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-slate-800/30 p-4 text-center space-y-2">
                <p className="text-xs text-slate-400">
                  Přihlaste se, abyste si mohli hru přidat do vlastněných, oblíbených nebo do wishlistu.
                </p>
                <Link
                  to="/login"
                  className="inline-block rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 transition-colors"
                >
                  Přihlásit se
                </Link>
              </div>
            )}
          </div>

          {/* Community Plugins List for this game */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PuzzleIcon className="h-4 w-4 text-purple-400" />
                <h3 className="text-sm font-bold text-white">Dostupné UI pluginy</h3>
              </div>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                {analytics?.game.approvedPluginsCount ?? 0}
              </span>
            </div>

            {analytics?.game.approvedPlugins && analytics.game.approvedPlugins.length > 0 ? (
              <div className="space-y-2">
                {analytics.game.approvedPlugins.map((plugin) => (
                  <Link
                    key={plugin.id}
                    to="/plugins/$pluginId"
                    params={{ pluginId: plugin.id }}
                    className="block rounded-xl border border-slate-800 bg-slate-800/40 p-3 hover:border-amber-500/50 hover:bg-slate-800/80 transition-all group"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors">
                        {plugin.name}
                      </p>
                      <span className="text-[10px] text-slate-400">v{plugin.version}</span>
                    </div>
                    {plugin.description && (
                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{plugin.description}</p>
                    )}
                    <span className="mt-2 inline-block text-[10px] font-semibold text-amber-400">
                      Vyzkoušet v sandboxu →
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Pro tuto hru zatím nebyl nahrán žádný komunitní plugin.
              </p>
            )}

            <div className="pt-1 border-t border-slate-800/80">
              <Link
                to="/plugins/new"
                search={{ gameId: game.id }}
                className="flex items-center justify-center gap-1.5 w-full rounded-xl border border-slate-700 bg-slate-800/50 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
              >
                <span>+</span>
                <span>Vytvořit herní plugin pro tuto hru</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

