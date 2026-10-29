import { createFileRoute } from '@tanstack/react-router'
import { StoreIcon, PlusCircleIcon } from '../components/icons'

export const Route = createFileRoute('/venues')({ component: VenuesPage })

function VenuesPage() {
  const venues = [
    {
      id: 'venue-1',
      name: 'Black Oil – Herní klub & Bar',
      city: 'Brno (Kotlářská 12)',
      gamesCount: '450+ her skladem',
      tables: '18 herních stolů',
      description: 'Legendární brněnský podnik pro deskovkáře i hráče wargamingu. Pivo, snacky a obrovská herotéka.',
    },
    {
      id: 'venue-2',
      name: 'Geekárna Café & Herna',
      city: 'Praha (Vršovice)',
      gamesCount: '280+ her skladem',
      tables: '12 stolů + 1 VIP salónek',
      description: 'Příjemná kavárna s deskovkami, výbornou kávou a pravidelnými tematickými večery.',
    },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <StoreIcon className="h-4 w-4" />
            Herny, kluby a firemní profily
          </div>
          <h1 className="text-3xl font-black text-white mt-1">Deskoherní podniky & Rezervace</h1>
          <p className="text-sm text-slate-400 mt-1">
            Najděte hernu ve svém okolí, prohlédněte si jejich katalog her k zapůjčení a rezervujte si stůl.
          </p>
        </div>

        <button
          type="button"
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:from-amber-400 transition-all self-start sm:self-auto"
        >
          <PlusCircleIcon className="h-4 w-4" />
          <span>Registrovat podnik</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {venues.map((venue) => (
          <div
            key={venue.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm hover:border-amber-500/40 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between text-xs text-amber-400 font-semibold mb-2">
                <span>📍 {venue.city}</span>
                <span className="bg-slate-800 px-2 py-0.5 rounded text-slate-300">{venue.tables}</span>
              </div>
              <h2 className="text-xl font-bold text-white mb-2">{venue.name}</h2>
              <p className="text-xs text-slate-400 leading-relaxed">{venue.description}</p>
              <div className="mt-4 text-xs font-medium text-emerald-400">
                📦 {venue.gamesCount}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
              <button
                type="button"
                className="text-xs font-semibold text-slate-300 hover:text-white underline"
              >
                Katalog k zapůjčení
              </button>
              <button
                type="button"
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
              >
                Rezervovat stůl
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

