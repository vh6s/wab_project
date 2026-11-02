import { useState, useEffect, useRef, type FormEvent } from 'react'
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { SwordsIcon, PlusCircleIcon, SearchIcon } from '../components/icons'
import { api, ApiError } from '../lib/api'
import type { Game, GameSession, GamesListResponse } from '../types/api'
import type { Plugin, PluginsListResponse } from '../types/plugin'

export const Route = createFileRoute('/sessions/new')({
  validateSearch: (search: Record<string, unknown>): { gameId?: string; pluginId?: string } => ({
    gameId: typeof search.gameId === 'string' ? search.gameId : undefined,
    pluginId: typeof search.pluginId === 'string' ? search.pluginId : undefined,
  }),
  component: CreateSessionPage,
})

function CreateSessionPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const navigate = useNavigate()
  const { gameId: initialGameId, pluginId: initialPluginId } = Route.useSearch()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')

  // Game selection state
  const [selectedGame, setSelectedGame] = useState<Game | null>(null)
  const [gameId, setGameId] = useState<string>(initialGameId || '')
  const [gameSearch, setGameSearch] = useState('')
  const [searchResults, setSearchResults] = useState<Game[]>([])
  const [popularGames, setPopularGames] = useState<Game[]>([])
  const [searching, setSearching] = useState(false)
  const [showSearchDropdown, setShowSearchDropdown] = useState(false)
  const searchContainerRef = useRef<HTMLDivElement>(null)

  // Plugin state
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [pluginId, setPluginId] = useState<string>(initialPluginId || '')

  // Session details
  const [locationType, setLocationType] = useState<'OFFLINE' | 'ONLINE'>('OFFLINE')
  const [location, setLocation] = useState('')
  const [startTime, setStartTime] = useState(() => new Date(Date.now() + 7200000).toISOString().slice(0, 16))
  const [minPlayers, setMinPlayers] = useState(2)
  const [maxPlayers, setMaxPlayers] = useState(4)
  const [experienceLevel, setExperienceLevel] = useState<'ALL' | 'BEGINNER' | 'EXPERIENCED' | 'COMPETITIVE'>('ALL')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowSearchDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  // Load initial game if passed in URL
  useEffect(() => {
    if (initialGameId) {
      api
        .get<{ game: Game }>(`/games/${initialGameId}`)
        .then((res) => {
          const g = res.game
          setSelectedGame(g)
          setGameId(g.id)
          setMinPlayers(g.minPlayers)
          setMaxPlayers(g.maxPlayers)
        })
        .catch(() => {
          setSelectedGame(null)
          setGameId('')
        })
    } else {
      // Load quick popular suggestions
      api
        .get<GamesListResponse | Game[]>('/games', { limit: 8, sort: 'popular' })
        .then((res) => {
          const list = Array.isArray(res) ? res : res.games ?? []
          setPopularGames(list)
        })
        .catch(() => {})
    }
  }, [initialGameId])

  // Live search query for games
  useEffect(() => {
    if (!gameSearch.trim()) {
      setSearchResults([])
      setSearching(false)
      return
    }

    setSearching(true)
    const timer = setTimeout(() => {
      api
        .get<GamesListResponse | Game[]>('/games', {
          search: gameSearch.trim(),
          limit: 10,
        })
        .then((res) => {
          const list = Array.isArray(res) ? res : res.games ?? []
          setSearchResults(list)
        })
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false))
    }, 200)

    return () => clearTimeout(timer)
  }, [gameSearch])

  // Load plugins when a game is chosen
  useEffect(() => {
    if (!gameId) {
      setPlugins([])
      setPluginId('')
      return
    }

    api
      .get<PluginsListResponse>('/plugins', { gameId })
      .then((res) => {
        const list = res.plugins || []
        setPlugins(list)
        if (initialPluginId && list.some((p) => p.id === initialPluginId)) {
          setPluginId(initialPluginId)
        } else if (list.length > 0) {
          setPluginId(list[0].id)
        } else {
          setPluginId('')
        }
      })
      .catch(() => {
        setPlugins([])
        setPluginId('')
      })
  }, [gameId, initialPluginId])

  const handleSelectGame = (g: Game) => {
    setSelectedGame(g)
    setGameId(g.id)
    setMinPlayers(g.minPlayers)
    setMaxPlayers(g.maxPlayers)
    setShowSearchDropdown(false)
    setGameSearch('')
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!gameId) return setError('Vyberte prosím deskovou hru.')
    if (maxPlayers < minPlayers) return setError('Maximální počet hráčů musí být alespoň stejný jako minimální.')

    setSubmitting(true)
    try {
      const res = await api.post<{ session: GameSession }>('/sessions', {
        title,
        description: description.trim() || undefined,
        gameId,
        pluginId: pluginId || undefined,
        startTime: new Date(startTime).toISOString(),
        locationType,
        location: locationType === 'OFFLINE' ? (location.trim() || undefined) : undefined,
        minPlayers: Number(minPlayers),
        maxPlayers: Number(maxPlayers),
        isPublic: true,
        experienceLevel,
      })
      navigate({ to: '/sessions/$sessionId', params: { sessionId: res.session.id } })
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.details?.length ? err.details.map((d) => d.message).join(', ') : err.message)
      } else {
        setError('Nepodařilo se vytvořit stůl. Zkontrolujte prosím vyplněné údaje.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="h-8 w-48 bg-slate-800 rounded animate-pulse mx-auto" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <SwordsIcon className="mx-auto h-12 w-12 text-slate-500" />
        <h1 className="text-2xl font-bold text-white">Přihlášení vyžadováno</h1>
        <p className="text-sm text-slate-300">Pro založení nového herního stolu se prosím nejprve přihlaste.</p>
        <div className="flex justify-center gap-3 pt-2">
          <Link to="/login" className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400">
            Přihlásit se
          </Link>
          <Link to="/register" className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">
            Registrace
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 space-y-6">
      <div>
        <Link to="/sessions" className="text-sm font-semibold text-slate-300 hover:text-amber-400 transition-colors">
          ← Zpět na herní stoly
        </Link>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-2">Založit nový herní stůl</h1>
        <p className="text-sm text-slate-300 mt-1">Vyberte hru, čas a pozvěte spoluhráče ke stolu.</p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm font-semibold text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
        <div>
          <label htmlFor="session-title" className="block text-sm font-semibold text-slate-200 mb-1.5">
            Název stolu *
          </label>
          <input
            id="session-title"
            type="text"
            required
            minLength={3}
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Např. Páteční večerní partička"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Desková hra: Searchable Autocomplete or Selected Card */}
          <div ref={searchContainerRef} className="relative">
            <label className="block text-sm font-semibold text-slate-200 mb-1.5">
              Desková hra *
            </label>

            {selectedGame ? (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/[0.08] p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {selectedGame.imageUrl ? (
                    <img
                      src={selectedGame.imageUrl}
                      alt={selectedGame.title}
                      className="h-11 w-11 rounded-lg object-cover border border-amber-500/30 shrink-0"
                    />
                  ) : (
                    <div className="h-11 w-11 rounded-lg bg-slate-800 flex items-center justify-center font-black text-amber-400 shrink-0 border border-slate-700 text-xs">
                      {selectedGame.title.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{selectedGame.title}</p>
                    <p className="text-xs text-slate-300 truncate">
                      {selectedGame.category || 'Desková hra'} · {selectedGame.minPlayers}–{selectedGame.maxPlayers} hráčů
                      {selectedGame.bggRank ? ` · #${selectedGame.bggRank}` : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGame(null)
                    setGameId('')
                    setShowSearchDropdown(true)
                  }}
                  className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-500/50 hover:text-white transition-colors"
                >
                  Změnit
                </button>
              </div>
            ) : (
              <div className="relative">
                <div className="relative">
                  <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    autoFocus
                    value={gameSearch}
                    onChange={(e) => {
                      setGameSearch(e.target.value)
                      setShowSearchDropdown(true)
                    }}
                    onFocus={() => setShowSearchDropdown(true)}
                    placeholder="Hledat hru (např. Catan, Prší, Mars...)"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                {/* Dropdown with live results or popular suggestions */}
                {showSearchDropdown && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-40 max-h-64 overflow-y-auto rounded-xl border border-slate-800 bg-[#0d121c] p-1.5 shadow-2xl backdrop-blur-md space-y-1">
                    {searching ? (
                      <div className="p-3 text-center text-xs text-slate-400">Vyhledávám v katalogu...</div>
                    ) : searchResults.length > 0 ? (
                      searchResults.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => handleSelectGame(g)}
                          className="w-full flex items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-slate-800/90 transition-colors group"
                        >
                          {g.imageUrl ? (
                            <img
                              src={g.imageUrl}
                              alt={g.title}
                              className="h-9 w-9 rounded-md object-cover border border-slate-700 shrink-0"
                            />
                          ) : (
                            <div className="h-9 w-9 rounded-md bg-slate-800 flex items-center justify-center font-bold text-amber-400 text-xs shrink-0">
                              {g.title.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 truncate">
                              {g.title}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {g.category || 'Desková hra'} · {g.minPlayers}–{g.maxPlayers} hráčů
                              {g.yearPublished ? ` (${g.yearPublished})` : ''}
                            </p>
                          </div>
                          {g.bggRank && (
                            <span className="text-[10px] font-extrabold text-amber-400 shrink-0">
                              #{g.bggRank}
                            </span>
                          )}
                        </button>
                      ))
                    ) : gameSearch.trim() ? (
                      <div className="p-3 text-center text-xs text-slate-400">
                        Žádná hra nebyla nalezena. Zkuste jiný název.
                      </div>
                    ) : popularGames.length > 0 ? (
                      <>
                        <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Populární a doporučené hry
                        </div>
                        {popularGames.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => handleSelectGame(g)}
                            className="w-full flex items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-slate-800/90 transition-colors group"
                          >
                            {g.imageUrl ? (
                              <img
                                src={g.imageUrl}
                                alt={g.title}
                                className="h-9 w-9 rounded-md object-cover border border-slate-700 shrink-0"
                              />
                            ) : (
                              <div className="h-9 w-9 rounded-md bg-slate-800 flex items-center justify-center font-bold text-amber-400 text-xs shrink-0">
                                {g.title.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-400 truncate">
                                {g.title}
                              </p>
                              <p className="text-[11px] text-slate-400 truncate">
                                {g.category || 'Desková hra'} · {g.minPlayers}–{g.maxPlayers} hráčů
                              </p>
                            </div>
                            {g.bggRank && (
                              <span className="text-[10px] font-extrabold text-amber-400 shrink-0">
                                #{g.bggRank}
                              </span>
                            )}
                          </button>
                        ))}
                      </>
                    ) : (
                      <div className="p-3 text-center text-xs text-slate-400">
                        Zadejte název hry pro vyhledání v katalogu.
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="session-plugin" className="block text-sm font-semibold text-slate-200 mb-1.5">
              Herní plugin (volitelné)
            </label>
            <select
              id="session-plugin"
              value={pluginId}
              onChange={(e) => setPluginId(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            >
              <option value="">Bez herního pluginu</option>
              {plugins.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            {plugins.length > 0 ? (
              <p className="text-[11px] text-amber-400/90 mt-1">
                K této hře je k dispozici {plugins.length}{' '}
                {plugins.length === 1 ? 'herní plugin' : 'herní pluginy'}!
              </p>
            ) : selectedGame ? (
              <p className="text-[11px] text-slate-400 mt-1">Pro tuto hru zatím není schválený herní plugin.</p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <span className="block text-sm font-semibold text-slate-200 mb-1.5">Způsob setkání</span>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Způsob setkání">
              {(['OFFLINE', 'ONLINE'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={locationType === mode}
                  onClick={() => setLocationType(mode)}
                  className={`rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                    locationType === mode
                      ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                      : 'border-slate-700 bg-slate-950 text-slate-300 hover:text-white'
                  }`}
                >
                  {mode === 'OFFLINE' ? 'Osobně' : 'Online'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="session-start" className="block text-sm font-semibold text-slate-200 mb-1.5">
              Datum a čas začátku *
            </label>
            <input
              id="session-start"
              type="datetime-local"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        {locationType === 'OFFLINE' && (
          <div>
            <label htmlFor="session-location" className="block text-sm font-semibold text-slate-200 mb-1.5">
              Místo setkání (herna nebo město)
            </label>
            <input
              id="session-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Např. Herna Brno, Kotlářská 12"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="session-min" className="block text-sm font-semibold text-slate-200 mb-1.5">
              Min. hráčů
            </label>
            <input
              id="session-min"
              type="number"
              min={1}
              max={12}
              value={minPlayers}
              onChange={(e) => setMinPlayers(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="session-max" className="block text-sm font-semibold text-slate-200 mb-1.5">
              Max. hráčů
            </label>
            <input
              id="session-max"
              type="number"
              min={1}
              max={12}
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="session-exp" className="block text-sm font-semibold text-slate-200 mb-1.5">
              Zkušenost hráčů
            </label>
            <select
              id="session-exp"
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value as 'ALL' | 'BEGINNER' | 'EXPERIENCED' | 'COMPETITIVE')}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            >
              <option value="ALL">Všichni hráči</option>
              <option value="BEGINNER">Začátečníci</option>
              <option value="EXPERIENCED">Pokročilí</option>
              <option value="COMPETITIVE">Turnajoví</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="session-desc" className="block text-sm font-semibold text-slate-200 mb-1.5">
            Poznámka pro spoluhráče (volitelné)
          </label>
          <textarea
            id="session-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Doplňující informace o hře nebo domluvě..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors disabled:opacity-50"
        >
          <PlusCircleIcon className="h-5 w-5" />
          <span>{submitting ? 'Zakládám stůl...' : 'Založit a otevřít stůl'}</span>
        </button>
      </form>
    </div>
  )
}
