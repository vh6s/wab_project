import { createFileRoute } from '@tanstack/react-router'
import { SwordsIcon, PlusCircleIcon, SearchIcon } from '../components/icons'

export const Route = createFileRoute('/sessions')({ component: SessionsPage })

function SessionsPage() {
  const sessions = [
    {
      id: 'session-1',
      title: 'Duna: Impérium – Večerní souboj o Arrakis',
      game: 'Duna: Impérium',
      host: 'Vojta_Strateg',
      location: 'Offline • Brno (Black Oil herna)',
      players: '3 / 4 hráčů',
      exp: 'Zkušení',
      time: 'Dnes v 19:30',
      status: 'OPEN',
    },
    {
      id: 'session-2',
      title: 'Kaskádie pro pohodový večer',
      game: 'Kaskádie (Cascaida)',
      host: 'Terka_Deskovky',
      location: 'Online • Hlasový & Video přenos',
      players: '2 / 4 hráčů',
      exp: 'Všichni vítáni',
      time: 'Dnes v 20:00',
      status: 'OPEN',
    },
    {
      id: 'session-3',
      title: 'Archy Nova – Komplexní stavba ZOO',
      game: 'Archa Nova',
      host: 'Kuba_99',
      location: 'Offline • Praha (Geekárna)',
      players: '1 / 3 hráčů',
      exp: 'Kompetitivní',
      time: 'Zítra v 18:00',
      status: 'OPEN',
    },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <SwordsIcon className="h-4 w-4" />
            Herní lobby & Matchmaking
          </div>
          <h1 className="text-3xl font-black text-white mt-1">Otevřená herní sezení</h1>
          <p className="text-sm text-slate-400 mt-1">
            Připojte se ke stolu, povídejte si s hráči přes WebRTC nebo vytvořte vlastní sezení pro vaše přátele.
          </p>
        </div>

        <button
          type="button"
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:from-amber-400 hover:to-amber-500 transition-all self-start sm:self-auto"
        >
          <PlusCircleIcon className="h-4 w-4" />
          <span>Založit nové sezení</span>
        </button>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex items-center gap-2">
          <button type="button" className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950">
            Všechna sezení
          </button>
          <button type="button" className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700">
            Online (WebRTC)
          </button>
          <button type="button" className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700">
            Offline (Osobní)
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Filtrovat podle hry či města..."
            className="h-8 w-full rounded-lg border border-slate-700 bg-slate-800 pl-8 pr-3 text-xs text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>
      </div>

      {/* Sessions list */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {sessions.map((session) => (
          <div
            key={session.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-6 hover:border-amber-500/40 transition-all"
          >
            <div>
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span className="font-semibold text-amber-400">{session.game}</span>
                <span className="bg-slate-800 px-2 py-0.5 rounded text-slate-300">{session.time}</span>
              </div>
              <h3 className="text-lg font-bold text-white mb-2 leading-snug">
                {session.title}
              </h3>
              <div className="space-y-1 text-xs text-slate-400">
                <p>📍 {session.location}</p>
                <p>👤 Založil: <span className="text-slate-300 font-medium">{session.host}</span></p>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-emerald-400">{session.players}</span>
                <span className="text-[10px] text-slate-500 ml-1.5">• {session.exp}</span>
              </div>
              <button
                type="button"
                className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
              >
                Vstoupit do stolu
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

