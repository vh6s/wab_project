import { Link } from '@tanstack/react-router'
import {
  LOCATION_TYPE_LABELS,
  TOURNAMENT_FORMAT_META,
  TOURNAMENT_STATUS_META,
  formatTournamentDateTime,
} from '../../lib/tournament-labels'
import type { Tournament } from '../../types/tournament'
import { GroupBadge } from '../groups/GroupBadge'
import { DiceIcon, PuzzleIcon, StoreIcon, TrophyIcon, UsersIcon } from '../icons'

interface TournamentCardProps {
  tournament: Tournament
}

export function TournamentCard({ tournament }: TournamentCardProps) {
  const formatMeta = TOURNAMENT_FORMAT_META[tournament.format]
  const statusMeta = TOURNAMENT_STATUS_META[tournament.status]
  const participantCount = tournament._count?.participants ?? 0
  const fillPercent = Math.min(
    100,
    Math.round((participantCount / Math.max(1, tournament.maxParticipants)) * 100)
  )
  const isClubOrganizer = tournament.organizer.role === 'BUSINESS_OWNER'

  return (
    <Link
      to="/tournaments/$tournamentId"
      params={{ tournamentId: tournament.id }}
      className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-5 transition-all hover:border-amber-500/50 hover:bg-slate-900 hover:shadow-lg hover:shadow-amber-500/5 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${formatMeta.badgeClass}`}
          >
            {formatMeta.shortLabel}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>
        </div>

        <div className="flex items-start gap-3">
          {tournament.game.imageUrl ? (
            <img
              src={tournament.game.imageUrl}
              alt={tournament.game.title}
              className="h-12 w-12 shrink-0 rounded-xl border border-slate-800 object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-800/70 text-amber-400">
              <DiceIcon className="h-6 w-6" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="line-clamp-2 text-lg font-bold text-white transition-colors group-hover:text-amber-400">
              {tournament.title}
            </h2>
            <p className="mt-0.5 truncate text-sm text-slate-400">{tournament.game.title}</p>
          </div>
        </div>

        {tournament.description && (
          <p className="line-clamp-2 text-sm text-slate-400">{tournament.description}</p>
        )}

        <div className="flex flex-wrap gap-2 text-xs text-slate-300">
          {tournament.group && (
            <GroupBadge
              group={tournament.group}
              isMembersOnly={tournament.isPublic === false}
              asLink={false}
            />
          )}
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-950/70 px-2.5 py-1 text-slate-300">
            <span>{LOCATION_TYPE_LABELS[tournament.locationType]}</span>
            {tournament.location && (
              <span className="max-w-[160px] truncate text-slate-400">
                • {tournament.location}
              </span>
            )}
          </span>
          {tournament.plugin && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-purple-500/20 bg-purple-500/10 px-2.5 py-1 text-purple-300">
              <PuzzleIcon className="h-3.5 w-3.5" />
              <span className="max-w-[140px] truncate">{tournament.plugin.name}</span>
            </span>
          )}
        </div>
      </div>

      <div className="mt-5 space-y-3 border-t border-slate-800/80 pt-4">
        <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
          <span className="inline-flex min-w-0 flex-1 items-center gap-1.5">
            {isClubOrganizer && (
              <StoreIcon className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-label="Herní klub" />
            )}
            <span
              title={tournament.organizer.username}
              className="truncate font-medium text-slate-300"
            >
              {tournament.organizer.username}
            </span>
            {isClubOrganizer && (
              <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                Klub
              </span>
            )}
          </span>
          <span className="shrink-0 whitespace-nowrap text-right">
            {formatTournamentDateTime(tournament.startTime)}
          </span>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <UsersIcon className="h-3.5 w-3.5 text-slate-400" />
              <span>
                {participantCount} / {tournament.maxParticipants} hráčů
              </span>
            </span>
            {tournament.prizeDescription && (
              <span className="inline-flex max-w-[50%] items-center gap-1 truncate text-amber-400">
                <TrophyIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tournament.prizeDescription}</span>
              </span>
            )}
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-amber-500 transition-all"
              style={{ width: `${fillPercent}%` }}
            />
          </div>
        </div>
      </div>
    </Link>
  )
}
