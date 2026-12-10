import { useState, useEffect, useRef, useId } from 'react'
import { SearchIcon } from '../icons'
import { api } from '../../lib/api'
import type { Game, GamesListResponse } from '../../types/api'

interface GameSearchSelectProps {
  selectedGame: Game | null
  onSelectGame: (game: Game) => void
  onClearGame: () => void
  error?: string
  label?: string
  required?: boolean
  disabled?: boolean
  placeholder?: string
}

export function GameSearchSelect({
  selectedGame,
  onSelectGame,
  onClearGame,
  error,
  label = 'Desková hra',
  required = false,
  disabled = false,
  placeholder = 'Hledat hru (např. Catan, Prší, Mars, Kostky...)',
}: GameSearchSelectProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<Game[]>([])
  const [popularGames, setPopularGames] = useState<Game[]>([])
  const [searching, setSearching] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const inputId = useId()

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  // Load popular suggestions once on mount
  useEffect(() => {
    api
      .get<GamesListResponse | Game[]>('/games', { limit: 8, sort: 'popular' })
      .then((res) => {
        const list = Array.isArray(res) ? res : res.games ?? []
        setPopularGames(list)
      })
      .catch(() => {})
  }, [])

  // Live debounced search
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([])
      setSearching(false)
      return
    }

    setSearching(true)
    const timer = setTimeout(() => {
      api
        .get<GamesListResponse | Game[]>('/games', {
          search: searchQuery.trim(),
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
  }, [searchQuery])

  const handleSelect = (game: Game) => {
    onSelectGame(game)
    setIsOpen(false)
    setSearchQuery('')
  }

  const handleClear = () => {
    onClearGame()
    setIsOpen(true)
    setSearchQuery('')
  }

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      {label && (
        <label
          htmlFor={selectedGame ? undefined : inputId}
          className="block text-sm font-semibold text-slate-200"
        >
          {label} {required && <span className="text-rose-400">*</span>}
        </label>
      )}

      {selectedGame ? (
        /* Selected Game Card */
        <div
          className={`rounded-xl border p-3 flex items-center justify-between gap-3 transition-colors ${
            error
              ? 'border-rose-500/50 bg-rose-500/[0.08]'
              : 'border-amber-500/40 bg-amber-500/[0.08]'
          }`}
        >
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
            disabled={disabled}
            onClick={handleClear}
            className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-500/50 hover:text-white disabled:opacity-50 transition-colors"
          >
            Změnit
          </button>
        </div>
      ) : (
        /* Search Input */
        <div className="relative">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id={inputId}
              type="search"
              disabled={disabled}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setIsOpen(true)
              }}
              onFocus={() => setIsOpen(true)}
              placeholder={placeholder}
              className={`w-full rounded-xl border py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none disabled:opacity-50 ${
                error
                  ? 'border-rose-500/50 bg-rose-500/10 focus:border-rose-500'
                  : 'border-slate-700 bg-slate-950 focus:border-amber-500'
              }`}
            />
          </div>

          {/* Autocomplete Dropdown */}
          {isOpen && !disabled && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-40 max-h-64 overflow-y-auto rounded-xl border border-slate-800 bg-[#0d121c] p-1.5 shadow-2xl backdrop-blur-md space-y-1">
              {searching ? (
                <div className="p-3 text-center text-xs text-slate-400">Vyhledávám v katalogu her...</div>
              ) : searchResults.length > 0 ? (
                searchResults.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => handleSelect(g)}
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
                    {g.bggRank ? (
                      <span className="text-[10px] font-extrabold text-amber-400 shrink-0">
                        #{g.bggRank}
                      </span>
                    ) : null}
                  </button>
                ))
              ) : searchQuery.trim() ? (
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
                      onClick={() => handleSelect(g)}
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
                      {g.bggRank ? (
                        <span className="text-[10px] font-extrabold text-amber-400 shrink-0">
                          #{g.bggRank}
                        </span>
                      ) : null}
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

      {error && <p className="text-xs text-rose-400 mt-1">{error}</p>}
    </div>
  )
}

