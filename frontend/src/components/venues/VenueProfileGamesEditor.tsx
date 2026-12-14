import { useMemo, useRef, useState } from 'react'
import { GameSearchSelect } from '../games/GameSearchSelect'
import { Pagination } from '../ui/Pagination'
import type { Game } from '../../types/api'
import type { VenueProfileGame } from '../../types/venue'

const GAMES_PER_PAGE = 20

type EditorGameFilterMode = 'all' | 'play' | 'rent'

export interface VenueGameDraft {
  gameId: string
  game: VenueProfileGame['game']
  availableToPlay: boolean
  availableToRent: boolean
  copyCount: number
}

interface VenueProfileGamesEditorProps {
  games: VenueGameDraft[]
  onChange: (games: VenueGameDraft[]) => void
}

export function VenueProfileGamesEditor({ games, onChange }: VenueProfileGamesEditorProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [filterMode, setFilterMode] = useState<EditorGameFilterMode>('all')
  const [page, setPage] = useState(1)
  const listTopRef = useRef<HTMLDivElement | null>(null)

  const addGame = (game: Game) => {
    if (games.some((item) => item.gameId === game.id)) {
      setSearchQuery(game.title)
      setFilterMode('all')
      setPage(1)
      return
    }
    onChange([
      {
        gameId: game.id,
        game,
        availableToPlay: true,
        availableToRent: false,
        copyCount: 1,
      },
      ...games,
    ])
    setSearchQuery('')
    setFilterMode('all')
    setPage(1)
  }

  const updateGame = (gameId: string, patch: Partial<VenueGameDraft>) => {
    onChange(games.map((game) => (game.gameId === gameId ? { ...game, ...patch } : game)))
  }

  const filteredGames = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return games.filter((item) => {
      if (filterMode === 'play' && !item.availableToPlay) return false
      if (filterMode === 'rent' && !item.availableToRent) return false
      if (query && !item.game.title.toLowerCase().includes(query)) return false
      return true
    })
  }, [games, searchQuery, filterMode])

  const totalPages = Math.max(1, Math.ceil(filteredGames.length / GAMES_PER_PAGE))
  const currentPage = Math.min(page, totalPages)
  const paginatedGames = useMemo(() => {
    const startIndex = (currentPage - 1) * GAMES_PER_PAGE
    return filteredGames.slice(startIndex, startIndex + GAMES_PER_PAGE)
  }, [filteredGames, currentPage])

  const handleSearchChange = (value: string) => {
    setSearchQuery(value)
    setPage(1)
  }

  const handleFilterChange = (mode: EditorGameFilterMode) => {
    setFilterMode(mode)
    setPage(1)
  }

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage)
    listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-white">
          Dostupné hry * ({games.length.toLocaleString('cs-CZ')})
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Vyberte alespoň jednu hru a označte, jak ji návštěvníci mohou využít.
        </p>
      </div>
      <GameSearchSelect
        selectedGame={null}
        onSelectGame={addGame}
        onClearGame={() => {}}
        label="Přidat hru"
        placeholder="Vyhledat hru v katalogu…"
      />

      {games.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-700 p-4 text-sm text-slate-400">
          Zatím jste nepřidali žádné hry.
        </p>
      ) : (
        <div ref={listTopRef} className="space-y-3 scroll-mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => handleSearchChange(event.target.value)}
              placeholder="Filtrovat přidané hry…"
              aria-label="Filtrovat přidané hry v herně"
              className="w-full sm:w-64 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'play', 'rent'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleFilterChange(mode)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                    filterMode === mode
                      ? 'border-amber-400 bg-amber-500 text-slate-950'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {mode === 'all' ? 'Vše' : mode === 'play' ? 'Na místě' : 'K půjčení'}
                </button>
              ))}
            </div>
          </div>

          {filteredGames.length === 0 ? (
            <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-400">
              Žádná přidaná hra neodpovídá vašemu filtru.
            </p>
          ) : (
            <>
              <ul className="space-y-3">
                {paginatedGames.map((item) => (
                  <li
                    key={item.gameId}
                    className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="font-semibold text-white">{item.game.title}</span>
                    <div className="flex flex-wrap items-center gap-4 text-sm text-slate-300">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={item.availableToPlay}
                          onChange={(event) =>
                            updateGame(item.gameId, { availableToPlay: event.target.checked })
                          }
                        />
                        Lze hrát na místě
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={item.availableToRent}
                          onChange={(event) =>
                            updateGame(item.gameId, { availableToRent: event.target.checked })
                          }
                        />
                        Lze zapůjčit
                      </label>
                      {item.availableToRent && (
                        <label className="flex items-center gap-2">
                          Počet kopií
                          <input
                            type="number"
                            min={1}
                            max={1000}
                            required
                            value={item.copyCount}
                            onChange={(event) =>
                              updateGame(item.gameId, { copyCount: Number(event.target.value) })
                            }
                            className="w-20 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-white"
                          />
                        </label>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onChange(games.filter((game) => game.gameId !== item.gameId))
                        }
                        className="text-rose-300 hover:text-rose-200"
                      >
                        Odebrat
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filteredGames.length}
                pageSize={GAMES_PER_PAGE}
                onPageChange={handlePageChange}
                ariaLabel="Stránkování dostupných her herny"
              />
            </>
          )}
        </div>
      )}
    </section>
  )
}
