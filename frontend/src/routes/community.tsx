import { createFileRoute } from '@tanstack/react-router'
import { UsersIcon, PlusCircleIcon } from '../components/icons'

export const Route = createFileRoute('/community')({ component: CommunityPage })

function CommunityPage() {
  const groups = [
    {
      id: 'grp-1',
      name: 'Euro-game Strategové Brno',
      members: '86 členů',
      description: 'Skupina pro milovníky těžších euroher (Lacerda, Brass, Uwe Rosenberg, Archa Nova). Pravidelné hraní v úterý.',
      type: 'Otevřená skupina',
    },
    {
      id: 'grp-2',
      name: 'Pivko & Katan Praha',
      members: '142 členů',
      description: 'Pohodové hraní Osadníků, Ticket to Ride, Krycích jmen a dalších párty her v pražských hospůdkách.',
      type: 'Otevřená skupina',
    },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <UsersIcon className="h-4 w-4" />
            Hráčské skupiny & Kluby
          </div>
          <h1 className="text-3xl font-black text-white mt-1">Komunita a herní skupiny</h1>
          <p className="text-sm text-slate-400 mt-1">
            Najděte svou stálou herní partu nebo vytvořte vlastní klub s uzavřeným i otevřeným členstvím.
          </p>
        </div>

        <button
          type="button"
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-2.5 text-xs font-bold text-slate-950 hover:from-amber-400 self-start sm:self-auto"
        >
          <PlusCircleIcon className="h-4 w-4" />
          <span>Vytvořit skupinu</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {groups.map((group) => (
          <div
            key={group.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm hover:border-amber-500/40 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between text-xs text-amber-400 font-semibold mb-2">
                <span>{group.type}</span>
                <span className="bg-slate-800 px-2.5 py-1 rounded text-slate-300">{group.members}</span>
              </div>
              <h2 className="text-xl font-bold text-white mb-2">{group.name}</h2>
              <p className="text-xs text-slate-400 leading-relaxed">{group.description}</p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400">Pravidelná setkání</span>
              <button
                type="button"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 transition-colors"
              >
                Připojit se ke skupině
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

