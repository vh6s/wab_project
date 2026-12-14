import { useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Pagination } from '../ui/Pagination'
import { VenueGameBorrowButton } from './VenueGameBorrowButton'
import type { VenueProfileGame } from '../../types/venue'

const GAMES_PER_PAGE = 24

type VenueGameFilterMode = 'all' | 'play' | 'rent'

interface VenueGamesSectionProps {
  venueId: string
  games: VenueProfileGame[]
  timeZone: string
  onGameBorrowed: (gameId: string) => void
}

function formatGameMeta(game: VenueProfileGame['game']): string {
  const parts: string[] = [game.category || 'Desková hra']

  if (game.minPlayers != null && game.maxPlayers != null) {
    parts.push(
      game.minPlayers === game.maxPlayers
        ? `${game.minPlayers} hráčů`
        : `${game.minPlayers}–${game.maxPlayers} hráčů`
    )
  } else if (game.minPlayers != null) {
    parts.push(`od ${game.minPlayers} hráčů`)
  }

  if (game.playTimeMinutes != null && game.playTimeMinutes > 0) {
    parts.push(`${game.playTimeMinutes} min`)
  }

  return parts.join(' · ')
}

export function VenueGamesSection({
  venueId,
  games,
  timeZone,
  onGameBorrowed,
}: VenueGamesSectionProps) {
  const [gameQuery, setGameQuery] = useState('')
  const [gameFilter, setGameFilter] = useState<VenueGameFilterMode>('all')
  const [page, setPage] = useState(1)
  const sectionRef = useRef<HTMLElement | null>(null)

  const filteredGames = useMemo(() => {
    const q = gameQuery.trim().toLowerCase()
    return games.filter((item) => {
      if (gameFilter === 'play' && !item.availableToPlay) return false
      if (gameFilter === 'rent' && !item.availableToRent) return false
      if (q && !item.game.title.toLowerCase().includes(q)) return false
      return true
    })
  }, [games, gameQuery, gameFilter])

  const totalPages = Math.max(1, Math.ceil(filteredGames.length / GAMES_PER_PAGE))
  const currentPage = Math.min(page, totalPages)
  const paginatedGames = useMemo(() => {
    const startIndex = (currentPage - 1) * GAMES_PER_PAGE
    return filteredGames.slice(startIndex, startIndex + GAMES_PER_PAGE)
  }, [filteredGames, currentPage])

  const handleQueryChange = (value: string) => {
    setGameQuery(value)
    setPage(1)
  }

  const handleFilterChange = (mode: VenueGameFilterMode) => {
    setGameFilter(mode)
    setPage(1)
  }

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage)
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const isFiltered = gameQuery.trim().length > 0 || gameFilter !== 'all'

  return (
    <section ref={sectionRef} className="space-y-4 scroll-mt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">
            Hry v nabídce ({games.length.toLocaleString('cs-CZ')})
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {isFiltered
              ? `Nalezeno ${filteredGames.length.toLocaleString('cs-CZ')} her odpovídajících filtru.`
              : 'Ověřte si, které hry si můžete zahrát nebo zapůjčit.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={gameQuery}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Najít hru…"
            aria-label="Hledat hru v herně"
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
          {(['all', 'play', 'rent'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => handleFilterChange(mode)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                gameFilter === mode
                  ? 'border-amber-400 bg-amber-500 text-slate-950'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              {mode === 'all' ? 'Vše' : mode === 'play' ? 'Na hraní' : 'K půjčení'}
            </button>
          ))}
        </div>
      </div>

      {filteredGames.length === 0 ? (
        <p className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-sm text-slate-400">
          Žádná hra neodpovídá vašemu výběru.
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedGames.map((item) => (
              <article
                key={item.gameId}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 transition-colors hover:border-slate-700"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="min-w-0 text-sm font-semibold leading-snug text-white">
                      <Link
                        to="/games/$gameId"
                        params={{ gameId: item.gameId }}
                        className="line-clamp-2 hover:text-amber-300 transition-colors focus:outline-none focus-visible:text-amber-300"
                      >
                        {item.game.title}
                      </Link>
                    </h3>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1">
                      {item.availableToPlay && (
                        <span className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-medium text-emerald-300">
                          Na místě
                        </span>
                      )}
                      {item.availableToRent && (
                        <span className="rounded-md border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
                          Půjčení
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="truncate text-xs text-slate-400">{formatGameMeta(item.game)}</p>
                </div>

                {item.availableToRent && (
                  <VenueGameBorrowButton
                    venueProfileId={venueId}
                    gameId={item.gameId}
                    availableCopies={item.availableCopies ?? 0}
                    timeZone={timeZone}
                    onBorrowed={() => onGameBorrowed(item.gameId)}
                  />
                )}
              </article>
            ))}
          </div>

          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredGames.length}
            pageSize={GAMES_PER_PAGE}
            onPageChange={handlePageChange}
            ariaLabel="Stránkování her v nabídce herny"
          />
        </>
      )}
    </section>
  )
}
