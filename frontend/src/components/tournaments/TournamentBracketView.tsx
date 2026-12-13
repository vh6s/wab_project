import { getPlayoffRoundLabel } from '../../lib/tournament-labels'
import type { TournamentMatch, TournamentMatchStage } from '../../types/tournament'
import { TournamentMatchCard } from './TournamentMatchCard'

interface TournamentBracketViewProps {
  matches: TournamentMatch[]
  stage: TournamentMatchStage
  title: string
  canManage: boolean
  currentUserId?: string
  openingSessionMatchId: string | null
  onOpenSession: (match: TournamentMatch) => void
  onEditResult: (match: TournamentMatch) => void
}

export function TournamentBracketView({
  matches,
  stage,
  title,
  canManage,
  currentUserId,
  openingSessionMatchId,
  onOpenSession,
  onEditResult,
}: TournamentBracketViewProps) {
  if (matches.length === 0) {
    return null
  }

  const rounds = Array.from(new Set(matches.map((m) => m.roundNumber))).sort((a, b) => a - b)
  const maxRound = rounds[rounds.length - 1] ?? 1

  if (stage === 'PLAYOFF') {
    return (
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <span className="text-xs text-slate-400 sm:hidden">Posunutím zobrazíte další kola →</span>
        </div>
        <div className="flex snap-x snap-mandatory gap-4 sm:gap-5 overflow-x-auto pb-2">
          {rounds.map((round) => {
            const roundMatches = matches
              .filter((m) => m.roundNumber === round)
              .sort((a, b) => a.matchOrder - b.matchOrder)

            return (
              <div key={round} className="flex min-w-[260px] snap-start flex-1 flex-col gap-3">
                <h3 className="rounded-lg bg-slate-950/80 px-3 py-1.5 text-center text-xs font-semibold uppercase tracking-wider text-amber-300">
                  {getPlayoffRoundLabel(round, maxRound, stage)}
                </h3>
                <div className="flex flex-1 flex-col justify-around gap-3">
                  {roundMatches.map((match) => (
                    <TournamentMatchCard
                      key={match.id}
                      match={match}
                      canManage={canManage}
                      currentUserId={currentUserId}
                      openingSessionMatchId={openingSessionMatchId}
                      onOpenSession={onOpenSession}
                      onEditResult={onEditResult}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </section>
    )
  }

  const groupNames = Array.from(
    new Set(matches.map((m) => m.groupName).filter((g): g is string => Boolean(g)))
  ).sort((a, b) => a.localeCompare(b))

  const groupsToRender = groupNames.length > 0 ? groupNames : [null]

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <h2 className="mb-4 text-lg font-bold text-white">{title}</h2>
      <div className="space-y-6">
        {groupsToRender.map((groupName) => {
          const groupMatches = matches.filter((m) =>
            groupName ? m.groupName === groupName : !m.groupName
          )
          const groupRounds = Array.from(new Set(groupMatches.map((m) => m.roundNumber))).sort(
            (a, b) => a - b
          )

          return (
            <div key={groupName ?? 'league'} className="space-y-4">
              {groupName && (
                <h3 className="text-sm font-bold uppercase tracking-wider text-purple-300">
                  {groupName}
                </h3>
              )}
              {groupRounds.map((round) => {
                const roundMatches = groupMatches
                  .filter((m) => m.roundNumber === round)
                  .sort((a, b) => a.matchOrder - b.matchOrder)

                return (
                  <div key={round} className="space-y-2.5">
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      {round}. kolo
                    </div>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {roundMatches.map((match) => (
                        <TournamentMatchCard
                          key={match.id}
                          match={match}
                          canManage={canManage}
                          currentUserId={currentUserId}
                          openingSessionMatchId={openingSessionMatchId}
                          onOpenSession={onOpenSession}
                          onEditResult={onEditResult}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </section>
  )
}
