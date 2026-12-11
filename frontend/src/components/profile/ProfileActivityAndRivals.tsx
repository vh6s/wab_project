import { Link } from '@tanstack/react-router'
import type { FrequentPlayerStat, MatchOutcome, RecentPlayerMatch } from '../../types/profile'
import { UserIcon, UsersIcon } from '../icons'

interface ProfileActivityAndRivalsProps {
  recentMatches: RecentPlayerMatch[]
  frequentPlayers: FrequentPlayerStat[]
}

const OUTCOME_BADGE: Record<MatchOutcome, { label: string; className: string }> = {
  WIN: {
    label: 'Výhra',
    className: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  DRAW: {
    label: 'Remíza',
    className: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  LOSS: {
    label: 'Prohra',
    className: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
}

function formatDate(dateStr: string): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(dateStr))
}

export function ProfileActivityAndRivals({
  recentMatches,
  frequentPlayers,
}: ProfileActivityAndRivalsProps) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-7">
        <h2 className="mb-4 text-lg font-bold text-white">Poslední odehrané partie</h2>

        {recentMatches.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-6 text-center text-sm text-slate-400">
            Zatím jste nedohráli žádnou partii ani turnajový zápas.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {recentMatches.map((match) => {
              const badge = OUTCOME_BADGE[match.outcome]
              const opponentNames = match.opponents.map((o) => o.username).join(', ')
              return (
                <li
                  key={match.id}
                  className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/75 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span className="truncate text-sm font-semibold text-white">
                        {match.game.title}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-400">
                      {match.title}
                      {opponentNames ? ` • Soupeři: ${opponentNames}` : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 text-xs">
                    {match.myScore !== null && (
                      <span className="rounded-lg bg-slate-900 px-2 py-1 font-mono font-bold text-amber-300">
                        {match.myScore} b.
                      </span>
                    )}
                    <span className="text-slate-500">{formatDate(match.playedAt)}</span>
                    {match.sessionId ? (
                      <Link
                        to="/sessions/$sessionId"
                        params={{ sessionId: match.sessionId }}
                        className="font-semibold text-amber-400 hover:underline"
                      >
                        Stůl
                      </Link>
                    ) : match.tournamentId ? (
                      <Link
                        to="/tournaments/$tournamentId"
                        params={{ tournamentId: match.tournamentId }}
                        className="font-semibold text-amber-400 hover:underline"
                      >
                        Turnaj
                      </Link>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-5">
        <div className="mb-4 flex items-center gap-2">
          <UsersIcon className="h-5 w-5 text-amber-400" />
          <h2 className="text-lg font-bold text-white">Nejčastější spoluhráči</h2>
        </div>

        {frequentPlayers.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-6 text-center text-sm text-slate-400">
            Po společných partiích s ostatními hráči zde uvidíte vaši vzájemnou bilanci.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {frequentPlayers.map((peer) => (
              <li
                key={peer.userId}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/75 px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {peer.avatarUrl ? (
                    <img
                      src={peer.avatarUrl}
                      alt={peer.username}
                      className="h-9 w-9 shrink-0 rounded-full border border-slate-700 object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-400">
                      <UserIcon className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-white">
                      {peer.username}
                    </span>
                    <span className="text-xs text-slate-400">
                      {peer.matchesTogether}{' '}
                      {peer.matchesTogether === 1 ? 'společná partie' : 'společných partií'}
                    </span>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-semibold text-emerald-300">
                  {peer.myWins}× výhra
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
