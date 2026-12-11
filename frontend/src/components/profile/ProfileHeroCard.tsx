import type { PlayerOverallStats, ProfilePlayerInfo } from '../../types/profile'
import { TrophyIcon, UserIcon } from '../icons'

interface ProfileHeroCardProps {
  player: ProfilePlayerInfo
  stats: PlayerOverallStats
  championships: number
  onEdit: () => void
}

const ROLE_LABELS: Record<string, string> = {
  USER: 'Hráč',
  BUSINESS_OWNER: 'Provozovatel herny',
  BUSINESS_EMPLOYEE: 'Člen týmu herny',
  ADMIN: 'Správce platformy',
}

function formatPlaytime(minutes: number): string {
  if (minutes <= 0) return '0 min'
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours === 0) return `${mins} min`
  return mins === 0 ? `${hours} h` : `${hours} h ${mins} min`
}

function formatMemberSince(dateStr: string): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(dateStr))
}

export function ProfileHeroCard({
  player,
  stats,
  championships,
  onEdit,
}: ProfileHeroCardProps) {
  const roleLabel = ROLE_LABELS[player.role] ?? 'Hráč'
  const statTiles = [
    {
      label: 'Odehrané partie',
      value: String(stats.totalMatches),
      sub: `${stats.uniqueGamesPlayed} různých her`,
    },
    {
      label: 'Výhry & úspěšnost',
      value: `${stats.winRatePercent} %`,
      sub: `${stats.wins} V • ${stats.draws} R • ${stats.losses} P`,
    },
    {
      label: 'Čas u stolu',
      value: formatPlaytime(stats.totalPlaytimeMinutes),
      sub: `${stats.totalPlaytimeHours} hodin celkem`,
    },
    {
      label: 'Nejvyšší skóre',
      value: stats.highestScore !== null ? String(stats.highestScore) : '—',
      sub: stats.averageScore !== null ? `Průměr: ${stats.averageScore}` : 'Zatím bez bodů',
    },
    {
      label: 'Turnajové tituly',
      value: String(championships),
      sub: championships > 0 ? 'Vítěz turnaje' : 'Zatím bez zlata',
    },
  ]

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6 shadow-xl">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          {player.avatarUrl ? (
            <img
              src={player.avatarUrl}
              alt={player.username}
              className="h-20 w-20 shrink-0 rounded-2xl border border-amber-500/30 object-cover shadow-md"
            />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/15 text-amber-300">
              <UserIcon className="h-9 w-9" />
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="truncate text-2xl font-extrabold text-white sm:text-3xl">
                {player.username}
              </h1>
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                {roleLabel}
              </span>
              {championships > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                  <TrophyIcon className="h-3.5 w-3.5" />
                  <span>{championships}× šampion</span>
                </span>
              )}
            </div>

            <p className="mt-1 text-xs text-slate-400">
              {player.email} • Členem od {formatMemberSince(player.createdAt)}
            </p>

            <p className="mt-2.5 max-w-2xl text-sm text-slate-300">
              {player.bio || 'Zatím jste o sobě nic nenapsali. Přidejte krátký medailonek, jaké hry máte nejraději.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onEdit}
          className="shrink-0 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-amber-500/50 hover:bg-slate-800 hover:text-white"
        >
          Upravit profil
        </button>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-5 sm:grid-cols-3 lg:grid-cols-5">
        {statTiles.map((tile) => (
          <div
            key={tile.label}
            className="rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-3"
          >
            <span className="block text-xs font-medium text-slate-400">{tile.label}</span>
            <span className="mt-1 block text-xl font-extrabold text-white">{tile.value}</span>
            <span className="mt-0.5 block text-[11px] text-slate-500">{tile.sub}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
