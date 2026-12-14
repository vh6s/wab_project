import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Tournament } from '../../types/tournament'
import { PlusCircleIcon, TrophyIcon } from '../icons'
import { TournamentCard } from '../tournaments/TournamentCard'
import { Pagination } from '../ui/Pagination'

const TOURNAMENTS_PAGE_SIZE = 6

interface GroupTournamentsTabProps {
  groupId: string
  tournaments: Tournament[]
  isMember: boolean
  isLoading: boolean
  error: string | null
  onRetry: () => void
}

export function GroupTournamentsTab({
  groupId,
  tournaments,
  isMember,
  isLoading,
  error,
  onRetry,
}: GroupTournamentsTabProps) {
  const [page, setPage] = useState(1)
  const totalPages = Math.max(1, Math.ceil(tournaments.length / TOURNAMENTS_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedTournaments = tournaments.slice(
    (safePage - 1) * TOURNAMENTS_PAGE_SIZE,
    safePage * TOURNAMENTS_PAGE_SIZE
  )

  return (
    <section aria-label="Turnaje skupiny" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Turnaje a ligy skupiny</h2>
          <p className="text-xs text-slate-400">
            Klubové šampionáty, ligy a přátelské turnaje této skupiny.
          </p>
        </div>

        {isMember && (
          <Link
            to="/tournaments/new"
            search={{ groupId }}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
          >
            <PlusCircleIcon aria-hidden="true" className="h-4 w-4" />
            <span>Vytvořit turnaj</span>
          </Link>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200 space-y-2">
          <p>{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500/30"
          >
            Zkusit znovu
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((item) => (
            <div key={item} className="h-52 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
          ))}
        </div>
      ) : tournaments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-10 text-center space-y-3">
          <TrophyIcon aria-hidden="true" className="mx-auto h-9 w-9 text-slate-500" />
          <h3 className="text-base font-bold text-white">Zatím zde nejsou žádné turnaje</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            {isMember
              ? 'Vytvořte první turnaj nebo ligu pro členy vaší skupiny.'
              : 'Připojte se ke skupině a zapojte se do budoucích klubových turnajů.'}
          </p>
          {isMember && (
            <Link
              to="/tournaments/new"
              search={{ groupId }}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
            >
              <PlusCircleIcon aria-hidden="true" className="h-4 w-4" />
              <span>Vytvořit první turnaj</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {pagedTournaments.map((tournament) => (
              <TournamentCard key={tournament.id} tournament={tournament} />
            ))}
          </div>
          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={tournaments.length}
            pageSize={TOURNAMENTS_PAGE_SIZE}
            onPageChange={setPage}
            ariaLabel="Stránkování turnajů skupiny"
          />
        </div>
      )}
    </section>
  )
}
