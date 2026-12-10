import { GameSearchSelect } from '../games/GameSearchSelect'
import type { Game } from '../../types/api'
import type { VenueProfileGame } from '../../types/venue'

export interface VenueGameDraft {
  gameId: string
  game: VenueProfileGame['game']
  availableToPlay: boolean
  availableToRent: boolean
}

interface VenueProfileGamesEditorProps {
  games: VenueGameDraft[]
  onChange: (games: VenueGameDraft[]) => void
}

export function VenueProfileGamesEditor({ games, onChange }: VenueProfileGamesEditorProps) {
  const addGame = (game: Game) => {
    if (games.some((item) => item.gameId === game.id)) return
    onChange([
      ...games,
      {
        gameId: game.id,
        game,
        availableToPlay: true,
        availableToRent: false,
      },
    ])
  }

  const updateGame = (gameId: string, patch: Partial<VenueGameDraft>) => {
    onChange(games.map((game) => (game.gameId === gameId ? { ...game, ...patch } : game)))
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-bold text-white">Dostupné hry *</h2>
        <p className="mt-1 text-sm text-slate-400">
          Vyberte alespoň jednu hru a označte, jak ji návštěvníci mohou využít.
        </p>
      </div>
      <GameSearchSelect
        selectedGame={null}
        onSelectGame={addGame}
        onClearGame={() => {}}
        label="Přidat hru"
        placeholder="Vyhledat hru v katalogu…"
      />
      {games.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-700 p-4 text-sm text-slate-400">
          Zatím jste nepřidali žádné hry.
        </p>
      ) : (
        <ul className="space-y-3">
          {games.map((item) => (
            <li
              key={item.gameId}
              className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="font-semibold text-white">{item.game.title}</span>
              <div className="flex flex-wrap items-center gap-4 text-sm text-slate-300">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={item.availableToPlay}
                    onChange={(event) =>
                      updateGame(item.gameId, { availableToPlay: event.target.checked })
                    }
                  />
                  Lze hrát na místě
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={item.availableToRent}
                    onChange={(event) =>
                      updateGame(item.gameId, { availableToRent: event.target.checked })
                    }
                  />
                  Lze zapůjčit
                </label>
                <button
                  type="button"
                  onClick={() => onChange(games.filter((game) => game.gameId !== item.gameId))}
                  className="text-rose-300 hover:text-rose-200"
                >
                  Odebrat
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
