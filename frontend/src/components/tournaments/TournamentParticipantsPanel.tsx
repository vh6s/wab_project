import type { TournamentParticipant, TournamentStatus } from '../../types/tournament'
import { UsersIcon } from '../icons'

interface TournamentParticipantsPanelProps {
  participants: TournamentParticipant[]
  status: TournamentStatus
  canManage: boolean
  isBusy: boolean
  onRemoveParticipant: (userId: string) => void
}

export function TournamentParticipantsPanel({
  participants,
  status,
  canManage,
  isBusy,
  onRemoveParticipant,
}: TournamentParticipantsPanelProps) {
  return (
    <aside className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="inline-flex items-center gap-2 text-base font-bold text-white">
          <UsersIcon className="h-4 w-4 text-amber-400" />
          <span>Registrovaní hráči ({participants.length})</span>
        </h2>
      </div>

      {participants.length === 0 ? (
        <p className="text-sm text-slate-400">Zatím není přihlášen žádný hráč.</p>
      ) : (
        <ul className="space-y-2">
          {participants.map((participant, index) => (
            <li
              key={participant.id}
              className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2.5 text-sm"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="w-6 shrink-0 font-mono text-xs text-slate-500">
                  #{participant.seed ?? index + 1}
                </span>
                <span className="truncate font-medium text-slate-100">
                  {participant.user.username}
                </span>
                {participant.groupName && (
                  <span className="rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-purple-300">
                    Sk. {participant.groupName}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {participant.finalRank !== null && (
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300">
                    {participant.finalRank}. místo
                  </span>
                )}
                {canManage && status === 'REGISTRATION' && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onRemoveParticipant(participant.userId)}
                    className="rounded-lg px-2 py-1 text-xs text-red-300 transition hover:bg-red-500/15 disabled:opacity-50"
                  >
                    Odebrat
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}
