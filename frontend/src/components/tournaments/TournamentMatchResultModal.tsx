import { useEffect, useState, type FormEvent } from 'react'
import type { RecordMatchResultPayload, TournamentMatch } from '../../types/tournament'
import { XIcon } from '../icons'

interface TournamentMatchResultModalProps {
  match: TournamentMatch | null
  isSaving: boolean
  errorMessage: string | null
  onClose: () => void
  onSubmit: (matchId: string, payload: RecordMatchResultPayload) => void
}

export function TournamentMatchResultModal({
  match,
  isSaving,
  errorMessage,
  onClose,
  onSubmit,
}: TournamentMatchResultModalProps) {
  const [p1Score, setP1Score] = useState(0)
  const [p2Score, setP2Score] = useState(0)
  const [winnerChoice, setWinnerChoice] = useState<'p1' | 'p2' | 'draw'>('p1')

  useEffect(() => {
    if (!match) return
    setP1Score(match.player1Score ?? 0)
    setP2Score(match.player2Score ?? 0)
    if (match.isDraw && match.stage !== 'PLAYOFF') {
      setWinnerChoice('draw')
    } else if (match.winnerId && match.winnerId === match.player2Id) {
      setWinnerChoice('p2')
    } else {
      setWinnerChoice('p1')
    }
  }, [match])

  useEffect(() => {
    if (!match) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [match, onClose])

  if (!match || !match.player1 || !match.player2) {
    return null
  }

  const allowDraw = match.stage !== 'PLAYOFF'

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (winnerChoice === 'draw') {
      onSubmit(match.id, {
        player1Score: p1Score,
        player2Score: p2Score,
        isDraw: true,
        winnerId: null,
      })
      return
    }
    onSubmit(match.id, {
      player1Score: p1Score,
      player2Score: p2Score,
      isDraw: false,
      winnerId: winnerChoice === 'p1' ? match.player1!.id : match.player2!.id,
    })
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-result-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="match-result-title" className="text-lg font-bold text-white">
            Zadat výsledek zápasu
          </h2>
          <button
            type="button"
            aria-label="Zavřít dialog"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200"
            >
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="p1-score" className="mb-1 block truncate text-xs font-medium text-slate-300">
                {match.player1.user.username}
              </label>
              <input
                id="p1-score"
                type="number"
                min={0}
                value={p1Score}
                onChange={(e) => setP1Score(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-center font-mono text-base text-white"
              />
            </div>

            <div>
              <label htmlFor="p2-score" className="mb-1 block truncate text-xs font-medium text-slate-300">
                {match.player2.user.username}
              </label>
              <input
                id="p2-score"
                type="number"
                min={0}
                value={p2Score}
                onChange={(e) => setP2Score(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-center font-mono text-base text-white"
              />
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-300">Vítěz zápasu</span>
            <div className={`grid gap-2 ${allowDraw ? 'grid-cols-3' : 'grid-cols-2'}`}>
              <button
                type="button"
                aria-pressed={winnerChoice === 'p1'}
                onClick={() => setWinnerChoice('p1')}
                className={`truncate rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                  winnerChoice === 'p1'
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
                }`}
              >
                {match.player1.user.username}
              </button>

              {allowDraw && (
                <button
                  type="button"
                  aria-pressed={winnerChoice === 'draw'}
                  onClick={() => setWinnerChoice('draw')}
                  className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                    winnerChoice === 'draw'
                      ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                      : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  Remíza
                </button>
              )}

              <button
                type="button"
                aria-pressed={winnerChoice === 'p2'}
                onClick={() => setWinnerChoice('p2')}
                className={`truncate rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                  winnerChoice === 'p2'
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
                }`}
              >
                {match.player2.user.username}
              </button>
            </div>
            {!allowDraw && (
              <p className="mt-1.5 text-[11px] text-slate-500">
                V play-off zápase musí postoupit jeden vítěz.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Zrušit
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {isSaving ? 'Ukládám...' : 'Uložit výsledek'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
