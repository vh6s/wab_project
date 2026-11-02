import { Link } from '@tanstack/react-router'
import type { GameSession } from '../../types/api'

interface SessionHeaderCardProps {
  session: GameSession
  isAuthenticated: boolean
  isHost: boolean
  isParticipant?: boolean
  freeSlots: number
  actionLoading: boolean
  hasPlugin: boolean
  showPlugin: boolean
  setShowPlugin: (val: boolean) => void
  showVideo: boolean
  setShowVideo: (val: boolean) => void
  onStatusChange: (status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED') => void
  onTogglePause: () => void
  onOpenFinishModal: () => void
  onJoinOrLeave: (action: 'join' | 'leave') => void
}

export function SessionHeaderCard({
  session,
  isAuthenticated,
  isHost,
  isParticipant,
  freeSlots,
  actionLoading,
  hasPlugin,
  showPlugin,
  setShowPlugin,
  showVideo,
  setShowVideo,
  onStatusChange,
  onTogglePause,
  onOpenFinishModal,
  onJoinOrLeave,
}: SessionHeaderCardProps) {
  const statusLabel =
    session.status === 'OPEN'
      ? 'Otevřený stůl'
      : session.status === 'IN_PROGRESS'
      ? session.gameState?.isPaused
        ? 'Pozastaveno'
        : 'Probíhá hra'
      : 'Dokončeno'

  return (
    <header className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-300">
        <Link to="/sessions" className="font-semibold hover:text-amber-400 transition-colors">
          ← Všechny herní stoly
        </Link>
        <span className="rounded-lg bg-slate-800 px-3 py-1 text-xs font-semibold text-amber-400">
          {statusLabel}
        </span>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-amber-400">{session.game?.title || 'Desková hra'}</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">{session.title}</h1>
          {session.description && <p className="text-sm text-slate-300 pt-1">{session.description}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isAuthenticated ? (
            <Link to="/login" className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950">
              Přihlásit se ke stolu
            </Link>
          ) : isHost ? (
            <>
              {session.status === 'OPEN' && (
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => onStatusChange('IN_PROGRESS')}
                  className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
                >
                  Zahájit hru
                </button>
              )}
              {session.status === 'IN_PROGRESS' && (
                <>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={onTogglePause}
                    className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
                  >
                    {session.gameState?.isPaused ? 'Pokračovat ve hře' : 'Pozastavit'}
                  </button>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={onOpenFinishModal}
                    className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
                  >
                    Ukončit a zapsat výsledky
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => onStatusChange('CANCELLED')}
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm font-semibold text-rose-300 hover:bg-rose-500/20"
              >
                Zrušit stůl
              </button>
            </>
          ) : isParticipant ? (
            <button
              type="button"
              disabled={actionLoading}
              onClick={() => onJoinOrLeave('leave')}
              className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm font-semibold text-rose-300"
            >
              Opustit stůl
            </button>
          ) : freeSlots > 0 && session.status !== 'COMPLETED' ? (
            <button
              type="button"
              disabled={actionLoading}
              onClick={() => onJoinOrLeave('join')}
              className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              Připojit se ke stolu
            </button>
          ) : null}

          {hasPlugin && (
            <button
              type="button"
              aria-pressed={showPlugin}
              onClick={() => setShowPlugin(!showPlugin)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-200 hover:text-white"
            >
              {showPlugin ? 'Skrýt herní plugin' : 'Zobrazit herní plugin'}
            </button>
          )}
          {isParticipant && (
            <button
              type="button"
              aria-pressed={showVideo}
              onClick={() => setShowVideo(!showVideo)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-200 hover:text-white"
            >
              {showVideo ? 'Skrýt video' : 'Videohovor'}
            </button>
          )}
        </div>
      </div>
    </header>
  )
}

