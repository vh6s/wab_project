import { createFileRoute } from '@tanstack/react-router'
import { TrophyIcon, PlusCircleIcon } from '../components/icons'

export const Route = createFileRoute('/tournaments')({ component: TournamentsPage })

function TournamentsPage() {
  const tournaments = [
    {
      id: 'tourn-1',
      title: 'Mistrovství ČR v Osadnících z Katanu 2026',
      game: 'Catan',
      organizer: 'Česká deskoherní asociace',
      date: '15. Listopad 2026',
      slots: '28 / 32 hráčů',
      prize: '15 000 Kč v poukázkách',
      format: 'Švýcarský systém + Pavouk',
    },
    {
      id: 'tourn-2',
      title: 'Kaskádie Speedrun & Body Cup',
      game: 'Kaskádie',
      organizer: 'Klub Deskovky Brno',
      date: '28. Listopad 2026',
      slots: '12 / 16 hráčů',
      prize: 'Hry a medaile',
      format: 'Skupiny + Finálový stůl',
    },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <TrophyIcon className="h-4 w-4" />
            Turnajový systém & E-Sport
          </div>
          <h1 className="text-3xl font-black text-white mt-1">Turnaje a ligy</h1>
          <p className="text-sm text-slate-400 mt-1">
            Zúčastněte se oficiálních i komunitních turnajů se systémem pavouků, rozlosováním a žebříčky.
          </p>
        </div>

        <button
          type="button"
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:from-amber-400 transition-all self-start sm:self-auto"
        >
          <PlusCircleIcon className="h-4 w-4" />
          <span>Vyhlásit turnaj</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {tournaments.map((tourn) => (
          <div
            key={tourn.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm hover:border-amber-500/40 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between text-xs mb-3">
                <span className="font-bold text-amber-400">{tourn.game}</span>
                <span className="bg-slate-800 px-2.5 py-1 rounded text-slate-300">{tourn.date}</span>
              </div>
              <h2 className="text-xl font-bold text-white mb-2">{tourn.title}</h2>
              <div className="space-y-1.5 text-xs text-slate-400 mt-3">
                <p>🏆 <strong>Výhry:</strong> {tourn.prize}</p>
                <p>⚙️ <strong>Formát:</strong> {tourn.format}</p>
                <p>👤 <strong>Pořadatel:</strong> {tourn.organizer}</p>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-400">Kapacita: {tourn.slots}</span>
              <button
                type="button"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 transition-colors"
              >
                Registrovat se
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

