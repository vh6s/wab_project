import type { TournamentStanding } from '../../types/tournament'

interface TournamentStandingsTableProps {
  title: string
  standings: TournamentStanding[]
  advancingCount?: number
}

export function TournamentStandingsTable({
  title,
  standings,
  advancingCount = 0,
}: TournamentStandingsTableProps) {
  if (standings.length === 0) {
    return null
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
      <div className="border-b border-slate-800 px-5 py-3.5">
        <h2 className="text-base font-bold text-white">{title}</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-950/70 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-2.5 sm:px-4 py-3">#</th>
              <th className="min-w-[120px] px-2.5 sm:px-4 py-3">Hráč</th>
              <th className="px-2 sm:px-3 py-3 text-center">Z</th>
              <th className="px-2 sm:px-3 py-3 text-center">V</th>
              <th className="px-2 sm:px-3 py-3 text-center">R</th>
              <th className="px-2 sm:px-3 py-3 text-center">P</th>
              <th className="px-2 sm:px-3 py-3 text-center">Skóre</th>
              <th className="px-2.5 sm:px-4 py-3 text-right">Body</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {standings.map((row, index) => {
              const isAdvancing = advancingCount > 0 && index < advancingCount
              return (
                <tr
                  key={row.participantId}
                  className={isAdvancing ? 'bg-emerald-500/5' : 'hover:bg-slate-800/30'}
                >
                  <td className="px-2.5 sm:px-4 py-3 font-mono text-xs text-slate-400 whitespace-nowrap">{index + 1}.</td>
                  <td className="min-w-[120px] px-2.5 sm:px-4 py-3 font-medium text-white whitespace-nowrap">
                    <span>{row.username}</span>
                    {isAdvancing && (
                      <span className="ml-2 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Postup
                      </span>
                    )}
                  </td>
                  <td className="px-2 sm:px-3 py-3 text-center text-slate-300">{row.played}</td>
                  <td className="px-2 sm:px-3 py-3 text-center text-emerald-300">{row.wins}</td>
                  <td className="px-2 sm:px-3 py-3 text-center text-slate-400">{row.draws}</td>
                  <td className="px-2 sm:px-3 py-3 text-center text-red-300">{row.losses}</td>
                  <td className="px-2 sm:px-3 py-3 text-center font-mono text-xs text-slate-300 whitespace-nowrap">
                    {row.scoreFor}:{row.scoreAgainst}
                  </td>
                  <td className="px-2.5 sm:px-4 py-3 text-right font-bold text-amber-400 whitespace-nowrap">{row.points}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
