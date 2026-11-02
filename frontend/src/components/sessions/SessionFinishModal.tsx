import type { Dispatch, SetStateAction, FormEvent } from 'react'
import type { GameSession } from '../../types/api'

interface SessionFinishModalProps {
  session: GameSession
  participantScores: Record<string, { score: number; isWinner: boolean }>
  setParticipantScores: Dispatch<SetStateAction<Record<string, { score: number; isWinner: boolean }>>>
  actionLoading: boolean
  onClose: () => void
  onFinishGame: (e: FormEvent) => void
  onCompleteWithoutResults: () => void
}

export function SessionFinishModal({
  session,
  participantScores,
  setParticipantScores,
  actionLoading,
  onClose,
  onFinishGame,
  onCompleteWithoutResults,
}: SessionFinishModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="finish-game-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 id="finish-game-title" className="text-base font-bold text-white">
            Ukončit hru a zapsat výsledky
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zavřít okno"
            className="rounded-lg p-1 text-slate-400 hover:text-white"
          >
            ✕
          </button>
        </div>

        <form onSubmit={onFinishGame} className="space-y-4">
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {session.participants?.map((p) => {
              const currentScore = participantScores[p.userId]?.score ?? 0
              const isWinner = Boolean(participantScores[p.userId]?.isWinner)
              return (
                <div
                  key={p.userId}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                    isWinner
                      ? 'border-amber-500/60 bg-amber-500/10'
                      : 'border-slate-800 bg-slate-950'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-white">{p.user?.username}</p>
                    <label className="flex items-center gap-2 mt-1 cursor-pointer text-xs text-slate-300">
                      <input
                        type="checkbox"
                        checked={isWinner}
                        onChange={(e) =>
                          setParticipantScores((prev) => ({
                            ...prev,
                            [p.userId]: {
                              score: prev[p.userId]?.score ?? 0,
                              isWinner: e.target.checked,
                            },
                          }))
                        }
                        className="rounded border-slate-600 text-amber-500 h-4 w-4"
                      />
                      <span>Vítěz partie</span>
                    </label>
                  </div>

                  <div className="flex items-center gap-2">
                    <label htmlFor={`score-${p.userId}`} className="text-xs text-slate-400">
                      Body:
                    </label>
                    <input
                      id={`score-${p.userId}`}
                      type="number"
                      value={currentScore}
                      onChange={(e) =>
                        setParticipantScores((prev) => ({
                          ...prev,
                          [p.userId]: {
                            isWinner: Boolean(prev[p.userId]?.isWinner),
                            score: parseInt(e.target.value, 10) || 0,
                          },
                        }))
                      }
                      className="w-20 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-right text-sm font-bold text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-3 border-t border-slate-800">
            <button
              type="submit"
              disabled={actionLoading}
              className="flex-1 rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 text-sm font-bold text-slate-950 transition-colors disabled:opacity-50"
            >
              {actionLoading ? 'Ukládám...' : 'Uložit a ukončit hru'}
            </button>
            <button
              type="button"
              disabled={actionLoading}
              onClick={onCompleteWithoutResults}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
            >
              Ukončit bez bodů
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

