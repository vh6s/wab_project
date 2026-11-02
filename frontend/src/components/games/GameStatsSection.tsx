import type { GameAnalytics } from '../../types/api'

interface GameStatsSectionProps {
  analytics: GameAnalytics
}

export function GameStatsSection({ analytics }: GameStatsSectionProps) {
  return (
    <section aria-labelledby="stats-heading" className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-6">
      <h2 id="stats-heading" className="text-lg font-bold text-white">
        Statistiky odehraných partií
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
          <p className="text-sm text-slate-300">Průměrná délka partie</p>
          <p className="text-xl font-bold text-white mt-1">
            {analytics.playtimeMetrics.averageActualDurationMinutes
              ? `${analytics.playtimeMetrics.averageActualDurationMinutes} min`
              : 'Zatím nezaznamenáno'}
          </p>
          {analytics.playtimeMetrics.durationDifferencePercent !== null && (
            <p className="text-xs text-slate-400 mt-1">
              {analytics.playtimeMetrics.durationDifferencePercent > 0 ? '+' : ''}
              {analytics.playtimeMetrics.durationDifferencePercent} % oproti údaji na krabici
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
          <p className="text-sm text-slate-300">Odehraný čas celkem</p>
          <p className="text-xl font-bold text-white mt-1">
            {analytics.playtimeMetrics.totalPlaytimeHours} hodin
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {analytics.sessionMetrics.totalSessions} zaznamenaných stolů
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
          <p className="text-sm text-slate-300">Průměrně hráčů u stolu</p>
          <p className="text-xl font-bold text-white mt-1">
            {analytics.playerMetrics.averagePlayersPerSession || '—'}
          </p>
          <p className="text-xs text-slate-400 mt-1">na jednu partii</p>
        </div>
      </div>

      {analytics.hallOfFame && analytics.hallOfFame.length > 0 && (
        <div className="border-t border-slate-800 pt-5 space-y-3">
          <h3 className="text-base font-bold text-white">Nejúspěšnější hráči</h3>
          <div className="divide-y divide-slate-800">
            {analytics.hallOfFame.map((winner, index) => (
              <div key={winner.userId} className="py-3 flex items-center justify-between text-sm">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 font-bold text-amber-400">
                    {index + 1}.
                  </span>
                  <span className="font-semibold text-white">{winner.username}</span>
                </div>
                <div className="flex items-center gap-4 text-slate-300">
                  <span>{winner.matchesPlayed} partií</span>
                  <span className="font-bold text-amber-400">{winner.wins} výher</span>
                  <span className="text-emerald-400 font-semibold">
                    ({winner.winRatePercent}% úspěšnost)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

