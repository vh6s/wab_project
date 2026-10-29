import { createFileRoute } from '@tanstack/react-router'
import { TrophyIcon } from '../components/icons'

export const Route = createFileRoute('/tournaments')({ component: TournamentsPage })

function TournamentsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
          <TrophyIcon className="h-4 w-4" />
          Turnaje a soutěže
        </div>
        <h1 className="text-3xl font-black text-white mt-1">Turnaje a ligy</h1>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-12 text-center space-y-3">
        <TrophyIcon className="mx-auto h-12 w-12 text-slate-600" />
        <h2 className="text-lg font-bold text-white">Tato sekce se připravuje</h2>
        <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
          Organizování turnajů, rozpisy zápasů a ligové žebříčky budou brzy k dispozici.
        </p>
      </div>
    </div>
  )
}
