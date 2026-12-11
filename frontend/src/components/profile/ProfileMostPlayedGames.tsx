import { Link } from '@tanstack/react-router'
import type { MostPlayedGameStat } from '../../types/profile'
import { DiceIcon } from '../icons'

interface ProfileMostPlayedGamesProps {
  games: MostPlayedGameStat[]
}

export function ProfileMostPlayedGames({ games }: ProfileMostPlayedGamesProps) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-white">Nejvíce hrané hry</h2>
          <p className="text-xs text-slate-400">
            Přehled vašich nejčastějších deskovek a úspěšnosti v nich
          </p>
        </div>
        <Link to="/games" className="text-xs font-semibold text-amber-400 hover:underline">
          Katalog her →
        </Link>
      </div>

      {games.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-6 text-center">
          <p className="text-sm text-slate-300">Zatím nemáte zaznamenanou žádnou odehranou hru.</p>
          <p className="mt-1 text-xs text-slate-500">
            Připojte se k hernímu stolu nebo turnaji a statistiky se automaticky doplní.
          </p>
          <div className="mt-4 flex justify-center gap-2.5">
            <Link
              to="/sessions"
              className="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
            >
              Najít herní stůl
            </Link>
            <Link
              to="/tournaments"
              className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Prohlédnout turnaje
            </Link>
          </div>
        </div>
      ) : (
        <ul className="space-y-3">
          {games.map((game, idx) => (
            <li
              key={game.gameId}
              className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5 transition hover:border-slate-700"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-amber-300">
                    #{idx + 1}
                  </span>
                  {game.imageUrl ? (
                    <img
                      src={game.imageUrl}
                      alt={game.title}
                      className="h-12 w-12 shrink-0 rounded-xl border border-slate-800 object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-amber-400">
                      <DiceIcon className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <Link
                      to="/games/$gameId"
                      params={{ gameId: game.gameId }}
                      className="block truncate text-sm font-bold text-white hover:text-amber-300"
                    >
                      {game.title}
                    </Link>
                    <p className="text-xs text-slate-400">
                      {game.category ?? 'Desková hra'} • {game.matchesPlayed}{' '}
                      {game.matchesPlayed === 1 ? 'partie' : game.matchesPlayed < 5 ? 'partie' : 'partií'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs sm:justify-end">
                  <div>
                    <span className="block text-slate-500">Bilance</span>
                    <span className="font-semibold text-slate-200">
                      {game.wins} V / {game.draws} R / {game.losses} P
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-500">Nejlepší skóre</span>
                    <span className="font-semibold text-amber-300">
                      {game.bestScore !== null ? game.bestScore : '—'}
                    </span>
                  </div>
                  <div className="min-w-[88px]">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-slate-500">Výhry</span>
                      <span className="font-bold text-emerald-300">{game.winRatePercent} %</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-400"
                        style={{ width: `${Math.min(100, Math.max(0, game.winRatePercent))}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
