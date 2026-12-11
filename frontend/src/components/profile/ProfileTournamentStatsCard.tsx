import { Link } from '@tanstack/react-router'
import {
  TOURNAMENT_FORMAT_META,
  TOURNAMENT_STATUS_META,
} from '../../lib/tournament-labels'
import type { PlayerTournamentStats } from '../../types/profile'
import { TrophyIcon } from '../icons'

interface ProfileTournamentStatsCardProps {
  tournamentStats: PlayerTournamentStats
}

function getRankBadge(rank: number | null) {
  if (rank === null) return null
  if (rank === 1) {
    return (
      <span className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
        1. místo
      </span>
    )
  }
  if (rank <= 3) {
    return (
      <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
        {rank}. místo
      </span>
    )
  }
  return (
    <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300">
      {rank}. místo
    </span>
  )
}

export function ProfileTournamentStatsCard({
  tournamentStats,
}: ProfileTournamentStatsCardProps) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrophyIcon className="h-5 w-5 text-amber-400" />
          <h2 className="text-lg font-bold text-white">Turnajová bilance</h2>
        </div>
        <Link to="/tournaments" className="text-xs font-semibold text-amber-400 hover:underline">
          Všechny turnaje →
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <span className="block text-[11px] text-slate-400">Účastí</span>
          <span className="mt-0.5 block text-lg font-bold text-white">
            {tournamentStats.tournamentsEntered}
          </span>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <span className="block text-[11px] text-slate-400">Tituly / Pódia</span>
          <span className="mt-0.5 block text-lg font-bold text-amber-300">
            {tournamentStats.championships} / {tournamentStats.podiumFinishes}
          </span>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <span className="block text-[11px] text-slate-400">Zápasy (V/R/P)</span>
          <span className="mt-0.5 block text-lg font-bold text-white">
            {tournamentStats.matchWins}/{tournamentStats.matchDraws}/{tournamentStats.matchLosses}
          </span>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <span className="block text-[11px] text-slate-400">Úspěšnost</span>
          <span className="mt-0.5 block text-lg font-bold text-emerald-300">
            {tournamentStats.winRatePercent} %
          </span>
        </div>
      </div>

      {tournamentStats.recentTournaments.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-4 text-center text-xs text-slate-400">
          Zatím jste se nezúčastnili žádného turnaje.
        </p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {tournamentStats.recentTournaments.map((t) => {
            const formatMeta = TOURNAMENT_FORMAT_META[t.format]
            const statusMeta = TOURNAMENT_STATUS_META[t.status]
            return (
              <li
                key={t.tournamentId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/75 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <Link
                    to="/tournaments/$tournamentId"
                    params={{ tournamentId: t.tournamentId }}
                    className="block truncate text-sm font-semibold text-white hover:text-amber-300"
                  >
                    {t.title}
                  </Link>
                  <p className="text-xs text-slate-400">
                    {t.game.title} • {formatMeta.shortLabel}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {getRankBadge(t.finalRank)}
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] ${statusMeta.badgeClass}`}>
                    {statusMeta.label}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
