import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  LOCATION_TYPE_LABELS,
  TOURNAMENT_FORMAT_META,
  TOURNAMENT_STATUS_META,
  formatTournamentDateTime,
} from '../../lib/tournament-labels'
import type { TournamentDetail } from '../../types/tournament'
import { GroupBadge } from '../groups/GroupBadge'
import { DiceIcon, PuzzleIcon, StoreIcon, TrophyIcon, UsersIcon } from '../icons'

interface TournamentHeaderProps {
  tournament: TournamentDetail
  canManage: boolean
  isAuthenticated: boolean
  isRegistered: boolean
  isActionBusy: boolean
  onLogin: () => void
  onRegister: () => void
  onUnregister: () => void
  onStart: () => void
  onAdvancePlayoff: () => void
  onDelete: () => void
}

export function TournamentHeader({
  tournament,
  canManage,
  isAuthenticated,
  isRegistered,
  isActionBusy,
  onLogin,
  onRegister,
  onUnregister,
  onStart,
  onAdvancePlayoff,
  onDelete,
}: TournamentHeaderProps) {
  const [confirmDelete, setConfirmDelete] = useState(false)

  const formatMeta = TOURNAMENT_FORMAT_META[tournament.format]
  const statusMeta = TOURNAMENT_STATUS_META[tournament.status]
  const participantCount = tournament.participants.length
  const isFull = participantCount >= tournament.maxParticipants
  const hasMinPlayers = participantCount >= tournament.minParticipants

  const groupMatches = tournament.matches.filter((m) => m.stage === 'GROUP')
  const canAdvanceToPlayoff =
    canManage &&
    tournament.format === 'GROUPS_AND_PLAYOFF' &&
    tournament.status === 'GROUP_STAGE' &&
    groupMatches.length > 0 &&
    groupMatches.every((m) => m.status === 'COMPLETED' || m.status === 'BYE')

  const champion =
    tournament.status === 'COMPLETED'
      ? tournament.participants.find((p) => p.finalRank === 1) ?? null
      : null

  return (
    <header className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link to="/tournaments" className="text-sm text-slate-400 hover:text-amber-400">
          ← Všechny turnaje
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {tournament.group && (
            <GroupBadge
              group={tournament.group}
              isMembersOnly={tournament.isPublic === false}
            />
          )}
          <span
            className={`rounded-full border px-3 py-1 text-xs font-medium ${formatMeta.badgeClass}`}
          >
            {formatMeta.label}
          </span>
          <span
            className={`rounded-full border px-3 py-1 text-xs font-medium ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-4">
          {tournament.game.imageUrl ? (
            <img
              src={tournament.game.imageUrl}
              alt={tournament.game.title}
              className="h-16 w-16 shrink-0 rounded-2xl border border-slate-800 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-slate-800 bg-slate-800/70 text-amber-400">
              <DiceIcon className="h-8 w-8" />
            </div>
          )}

          <div>
            <h1 className="text-2xl font-extrabold text-white sm:text-3xl">{tournament.title}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-400">
              <span className="font-medium text-amber-300">{tournament.game.title}</span>
              <span className="inline-flex items-center gap-1.5">
                {tournament.organizer.role === 'BUSINESS_OWNER' && (
                  <StoreIcon className="h-4 w-4 text-amber-400" />
                )}
                <span>Pořadatel: {tournament.organizer.username}</span>
              </span>
              {tournament.plugin && (
                <span className="inline-flex items-center gap-1 text-purple-300">
                  <PuzzleIcon className="h-4 w-4" />
                  <span>{tournament.plugin.name}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tournament.status === 'REGISTRATION' && !isRegistered && (
            isAuthenticated ? (
              <button
                type="button"
                disabled={isFull || isActionBusy}
                onClick={onRegister}
                className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isFull ? 'Kapacita naplněna' : 'Přihlásit se do turnaje'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onLogin}
                className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
              >
                Přihlásit se k účasti
              </button>
            )
          )}

          {tournament.status === 'REGISTRATION' && isRegistered && (
            <button
              type="button"
              disabled={isActionBusy}
              onClick={onUnregister}
              className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
            >
              Odhlásit se z turnaje
            </button>
          )}

          {canManage && tournament.status === 'REGISTRATION' && (
            <button
              type="button"
              disabled={!hasMinPlayers || isActionBusy}
              onClick={onStart}
              title={
                hasMinPlayers
                  ? 'Rozlosovat a zahájit turnaj'
                  : `Pro start je potřeba alespoň ${tournament.minParticipants} hráčů`
              }
              className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Zahájit a rozlosovat turnaj
            </button>
          )}

          {canAdvanceToPlayoff && (
            <button
              type="button"
              disabled={isActionBusy}
              onClick={onAdvancePlayoff}
              className="rounded-xl bg-purple-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-400 disabled:opacity-50"
            >
              Postoupit do Play-off
            </button>
          )}

          {canManage && !confirmDelete && (
            <button
              type="button"
              disabled={isActionBusy}
              onClick={() => setConfirmDelete(true)}
              className="rounded-xl border border-red-500/40 px-3.5 py-2.5 text-sm font-medium text-red-300 transition hover:bg-red-500/15"
            >
              Smazat turnaj
            </button>
          )}

          {canManage && confirmDelete && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/50 bg-red-500/10 px-3 py-1.5">
              <span className="text-xs text-red-200">Opravdu smazat?</span>
              <button
                type="button"
                disabled={isActionBusy}
                onClick={onDelete}
                className="rounded-lg bg-red-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-400"
              >
                Ano, smazat
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                Ne
              </button>
            </div>
          )}
        </div>
      </div>

      {champion && (
        <div className="mt-5 flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3">
          <TrophyIcon className="h-6 w-6 shrink-0 text-amber-400" />
          <div className="text-sm">
            <span className="font-semibold text-amber-300">Vítěz turnaje: </span>
            <span className="font-bold text-white">{champion.user.username}</span>
          </div>
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-800/80 pt-4 text-sm text-slate-300 sm:grid-cols-3">
        <div>
          <span className="block text-xs text-slate-500">Termín konání</span>
          <span>{formatTournamentDateTime(tournament.startTime)}</span>
        </div>
        <div>
          <span className="block text-xs text-slate-500">Místo</span>
          <span>
            {LOCATION_TYPE_LABELS[tournament.locationType]}
            {tournament.location ? ` • ${tournament.location}` : ''}
          </span>
        </div>
        <div>
          <span className="block text-xs text-slate-500">Účastníci</span>
          <span className="inline-flex items-center gap-1.5">
            <UsersIcon className="h-4 w-4 text-amber-400" />
            <span>
              {participantCount} / {tournament.maxParticipants} (min. {tournament.minParticipants})
            </span>
          </span>
        </div>
      </div>

      {(tournament.description || tournament.rulesNotes || tournament.prizeDescription) && (
        <div className="mt-4 space-y-2 border-t border-slate-800/80 pt-4 text-sm text-slate-300">
          {tournament.description && <p>{tournament.description}</p>}
          {tournament.prizeDescription && (
            <p className="text-amber-300">
              <span className="font-semibold">Ceny:</span> {tournament.prizeDescription}
            </p>
          )}
          {tournament.rulesNotes && (
            <p className="text-slate-400">
              <span className="font-semibold text-slate-300">Pravidla:</span> {tournament.rulesNotes}
            </p>
          )}
        </div>
      )}
    </header>
  )
}
