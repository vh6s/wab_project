import { createFileRoute } from '@tanstack/react-router'
import { DiceIcon, SearchIcon } from '../components/icons'

export const Route = createFileRoute('/games')({ component: GamesPage })

function GamesPage() {
  const sampleGames = [
    {
      id: 'game-1',
      title: 'Duna: Impérium',
      category: 'Sci-fi / Strategie',
      players: '1 - 4 hráčů',
      time: '60 - 120 min',
      rating: '8.8 / 10',
      description: 'Napínavý deck-building a worker-placement v ikonickém univerzu Franka Herberta.',
    },
    {
      id: 'game-2',
      title: 'Archa Nova',
      category: 'Ekonomická / Strategická',
      players: '1 - 4 hráčů',
      time: '90 - 150 min',
      rating: '8.6 / 10',
      description: 'Navrhněte a vybudujte moderní, vědecky řízenou zoologickou zahradu s podporou ochranářských projektů.',
    },
    {
      id: 'game-3',
      title: 'Kaskádie',
      category: 'Rodinná / Příroda',
      players: '1 - 4 hráčů',
      time: '30 - 45 min',
      rating: '8.1 / 10',
      description: 'Tvorba harmonického ekosystému severozápadního Pacifiku prokládáním dílků prostředí a zvířat.',
    },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <DiceIcon className="h-4 w-4" />
            Centrální katalog deskových her
          </div>
          <h1 className="text-3xl font-black text-white mt-1">Databáze her & Analytika</h1>
          <p className="text-sm text-slate-400 mt-1">
            Procházejte tituly, čtěte recenze, analyzujte statistiky odehraných partií a přidávejte hry do své sbírky.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Hledat hru podle názvu či kategorie..."
            className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900 pl-9 pr-4 text-xs text-slate-200 placeholder-slate-400 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>
      </div>

      {/* Grid of games */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {sampleGames.map((game) => (
          <div
            key={game.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm hover:border-amber-500/40 transition-all group"
          >
            <div>
              <div className="flex items-center justify-between text-xs mb-3">
                <span className="rounded-full bg-slate-800 px-2.5 py-1 text-slate-300 font-medium border border-slate-700">
                  {game.category}
                </span>
                <span className="font-bold text-amber-400">★ {game.rating}</span>
              </div>

              <h2 className="text-xl font-bold text-white group-hover:text-amber-400 transition-colors">
                {game.title}
              </h2>
              <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                {game.description}
              </p>

              <div className="mt-4 flex items-center gap-4 text-xs text-slate-400 border-t border-slate-800/80 pt-3">
                <span>👥 {game.players}</span>
                <span>⏱️ {game.time}</span>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between gap-2">
              <button
                type="button"
                className="flex-1 rounded-xl bg-slate-800 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
              >
                + Do mé sbírky
              </button>
              <button
                type="button"
                className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-400 hover:bg-amber-500 hover:text-slate-950 transition-colors"
              >
                Statistiky →
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

