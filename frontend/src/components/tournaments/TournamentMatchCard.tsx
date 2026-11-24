import { MATCH_STATUS_META } from '../../lib/tournament-labels'
import type { TournamentMatch } from '../../types/tournament'

interface TournamentMatchCardProps {
  match: TournamentMatch
  canManage: boolean
  currentUserId?: string
  openingSessionMatchId: string | null
  onOpenSession: (match: TournamentMatch) => void
  onEditResult: (match: TournamentMatch) => void
}

export function TournamentMatchCard({
  match,
  canManage,
  currentUserId,
  openingSessionMatchId,
  onOpenSession,
  onEditResult,
}: TournamentMatchCardProps) {
  const statusMeta = MATCH_STATUS_META[match.status]
  const isPlayerInMatch =
    Boolean(currentUserId) &&
    (match.player1?.userId === currentUserId || match.player2?.userId === currentUserId)

  const hasBothPlayers = Boolean(match.player1 && match.player2)
  const isPlayable = match.status === 'READY' || match.status === 'IN_PROGRESS'
  const canOpenTable = hasBothPlayers && isPlayable && (canManage || isPlayerInMatch)
  const canRecordResult = hasBothPlayers && isPlayable && canManage

  const p1Won = Boolean(match.winnerId && match.player1Id === match.winnerId)
  const p2Won = Boolean(match.winnerId && match.player2Id === match.winnerId)

  return (
    <article className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 shadow-sm">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-slate-500">
          {match.groupName ? `Skupina ${match.groupName} • ` : ''}Zápas #{match.matchOrder}
        </span>
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}
        >
          {match.isDraw ? 'Remíza' : statusMeta.label}
        </span>
      </div>

      <div className="space-y-1.5">
        <PlayerSlot
          username={match.player1?.user.username ?? (match.status === 'BYE' ? '—' : 'Čeká se')}
          score={match.player1Score}
          isWinner={p1Won}
          isPlaceholder={!match.player1}
        />
        <PlayerSlot
          username={match.player2?.user.username ?? (match.status === 'BYE' ? 'Volný los (BYE)' : 'Čeká se')}
          score={match.player2Score}
          isWinner={p2Won}
          isPlaceholder={!match.player2}
        />
      </div>

      {(canOpenTable || canRecordResult) && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-800/80 pt-2.5">
          {canOpenTable && (
            <button
              type="button"
              disabled={openingSessionMatchId === match.id}
              onClick={() => onOpenSession(match)}
              className="flex-1 rounded-lg bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25 disabled:opacity-50"
            >
              {openingSessionMatchId === match.id
                ? 'Otevírám stůl...'
                : match.sessionId
                  ? 'Vstoupit ke stolu'
                  : 'Otevřít herní stůl'}
            </button>
          )}
          {canRecordResult && (
            <button
              type="button"
              onClick={() => onEditResult(match)}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              Zadat výsledek
            </button>
          )}
        </div>
      )}
    </article>
  )
}

interface PlayerSlotProps {
  username: string
  score: number | null
  isWinner: boolean
  isPlaceholder: boolean
}

function PlayerSlot({ username, score, isWinner, isPlaceholder }: PlayerSlotProps) {
  return (
    <div
      className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm ${
        isWinner
          ? 'border border-emerald-500/35 bg-emerald-500/10 font-semibold text-emerald-200'
          : 'bg-slate-900/90 text-slate-200'
      }`}
    >
      <span className={`truncate ${isPlaceholder ? 'italic text-slate-500' : ''}`}>
        {username}
      </span>
      {score !== null && (
        <span className="ml-2 shrink-0 rounded bg-slate-950/70 px-1.5 py-0.5 font-mono text-xs font-bold text-amber-300">
          {score}
        </span>
      )}
    </div>
  )
}
