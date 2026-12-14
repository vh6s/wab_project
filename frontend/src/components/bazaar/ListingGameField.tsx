import type { Game } from '../../types/api'
import type { BazaarListing } from '../../types/bazaar'
import { GameSearchSelect } from '../games/GameSearchSelect'

export type GameAction = 'keep' | 'remove' | 'replace'

interface ListingGameFieldProps {
  currentGame: BazaarListing['game']
  action: GameAction
  onActionChange: (action: GameAction) => void
  selectedGame: Game | null
  onSelectGame: (game: Game | null) => void
  disabled: boolean
}

const smallButtonClass =
  'rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50'

export function ListingGameField({
  currentGame,
  action,
  onActionChange,
  selectedGame,
  onSelectGame,
  disabled,
}: ListingGameFieldProps) {
  if (currentGame && action !== 'replace') {
    return (
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-300">
          Propojená hra z katalogu
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5">
          <p className={`text-sm ${action === 'remove' ? 'text-slate-500 line-through' : 'text-white'}`}>
            {currentGame.title}
          </p>
          <div className="flex gap-2">
            {action === 'remove' ? (
              <button type="button" disabled={disabled} onClick={() => onActionChange('keep')} className={smallButtonClass}>
                Vrátit zpět
              </button>
            ) : (
              <>
                <button type="button" disabled={disabled} onClick={() => onActionChange('replace')} className={smallButtonClass}>
                  Změnit
                </button>
                <button type="button" disabled={disabled} onClick={() => onActionChange('remove')} className={smallButtonClass}>
                  Odebrat
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <GameSearchSelect
        label="Propojit hru z katalogu (volitelné)"
        selectedGame={selectedGame}
        onSelectGame={onSelectGame}
        onClearGame={() => onSelectGame(null)}
        disabled={disabled}
      />
      {currentGame && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            onSelectGame(null)
            onActionChange('keep')
          }}
          className={smallButtonClass}
        >
          Ponechat původní hru
        </button>
      )}
    </div>
  )
}