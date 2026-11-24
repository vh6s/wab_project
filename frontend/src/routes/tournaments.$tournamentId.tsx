import { useCallback, useEffect, useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { TournamentBracketView } from '../components/tournaments/TournamentBracketView'
import { TournamentHeader } from '../components/tournaments/TournamentHeader'
import { TournamentMatchResultModal } from '../components/tournaments/TournamentMatchResultModal'
import { TournamentParticipantsPanel } from '../components/tournaments/TournamentParticipantsPanel'
import { TournamentStandingsTable } from '../components/tournaments/TournamentStandingsTable'
import { useAuth } from '../context/AuthContext'
import { ApiError, api } from '../lib/api'
import type {
  MatchSessionResponse,
  RecordMatchResultPayload,
  TournamentDetailResponse,
  TournamentMatch,
} from '../types/tournament'

export const Route = createFileRoute('/tournaments/$tournamentId')({
  component: TournamentDetailPage,
})

function TournamentDetailPage() {
  const { tournamentId } = Route.useParams()
  const navigate = useNavigate()
  const { user, isAuthenticated, login } = useAuth()

  const [detail, setDetail] = useState<TournamentDetailResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [isActionBusy, setIsActionBusy] = useState(false)
  const [openingSessionMatchId, setOpeningSessionMatchId] = useState<string | null>(null)

  const [editingMatch, setEditingMatch] = useState<TournamentMatch | null>(null)
  const [isSavingResult, setIsSavingResult] = useState(false)
  const [resultError, setResultError] = useState<string | null>(null)

  const loadDetail = useCallback(async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const data = await api.get<TournamentDetailResponse>(`/tournaments/${tournamentId}`)
      setDetail(data)
    } catch (err) {
      setLoadError(
        err instanceof ApiError
          ? err.message
          : 'Turnaj se nepodařilo načíst. Zkontrolujte připojení a zkuste to znovu.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [tournamentId])

  useEffect(() => {
    void loadDetail()
  }, [loadDetail])

  const runAction = async (fn: () => Promise<void>) => {
    setActionError(null)
    setIsActionBusy(true)
    try {
      await fn()
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : 'Akci se nepodařilo provést. Zkuste to prosím znovu.'
      )
    } finally {
      setIsActionBusy(false)
    }
  }

  const handleRegister = () =>
    void runAction(async () => {
      await api.post(`/tournaments/${tournamentId}/register`)
      await loadDetail()
    })

  const handleUnregister = () =>
    void runAction(async () => {
      await api.delete(`/tournaments/${tournamentId}/register`)
      await loadDetail()
    })

  const handleRemoveParticipant = (userId: string) =>
    void runAction(async () => {
      await api.delete(`/tournaments/${tournamentId}/participants/${userId}`)
      await loadDetail()
    })

  const handleStart = () =>
    void runAction(async () => {
      const updated = await api.post<TournamentDetailResponse>(`/tournaments/${tournamentId}/start`)
      setDetail(updated)
    })

  const handleAdvancePlayoff = () =>
    void runAction(async () => {
      const updated = await api.post<TournamentDetailResponse>(
        `/tournaments/${tournamentId}/advance-playoff`
      )
      setDetail(updated)
    })

  const handleDelete = () =>
    void runAction(async () => {
      await api.delete(`/tournaments/${tournamentId}`)
      await navigate({ to: '/tournaments' })
    })

  const handleOpenSession = async (match: TournamentMatch) => {
    setActionError(null)
    setOpeningSessionMatchId(match.id)
    try {
      const res = await api.post<MatchSessionResponse>(
        `/tournaments/${tournamentId}/matches/${match.id}/session`
      )
      await navigate({
        to: '/sessions/$sessionId',
        params: { sessionId: res.session.id },
      })
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : 'Nepodařilo se otevřít herní stůl pro tento zápas.'
      )
    } finally {
      setOpeningSessionMatchId(null)
    }
  }

  const handleSaveMatchResult = async (matchId: string, payload: RecordMatchResultPayload) => {
    setResultError(null)
    setIsSavingResult(true)
    try {
      const updated = await api.patch<TournamentDetailResponse>(
        `/tournaments/${tournamentId}/matches/${matchId}/result`,
        payload
      )
      setDetail({
        tournament: updated.tournament,
        standings: updated.standings,
        groupStandings: updated.groupStandings,
      })
      setEditingMatch(null)
    } catch (err) {
      setResultError(
        err instanceof ApiError ? err.message : 'Výsledek zápasu se nepodařilo uložit.'
      )
    } finally {
      setIsSavingResult(false)
    }
  }

  if (isLoading) {
    return (
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="h-48 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
        <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
      </main>
    )
  }

  if (loadError || !detail) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 text-center">
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-8">
          <p className="text-sm text-red-200">{loadError ?? 'Turnaj nebyl nalezen.'}</p>
          <div className="mt-4 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => void loadDetail()}
              className="rounded-xl bg-slate-800 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700"
            >
              Zkusit znovu
            </button>
            <Link
              to="/tournaments"
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Zpět na turnaje
            </Link>
          </div>
        </div>
      </main>
    )
  }

  const { tournament, standings, groupStandings } = detail
  const canManage =
    Boolean(user) && (user!.id === tournament.organizerId || user!.role === 'ADMIN')
  const isRegistered = Boolean(user && tournament.participants.some((p) => p.userId === user.id))

  const playoffMatches = tournament.matches.filter((m) => m.stage === 'PLAYOFF')
  const leagueMatches = tournament.matches.filter((m) => m.stage === 'LEAGUE')
  const groupMatches = tournament.matches.filter((m) => m.stage === 'GROUP')
  const groupEntries = Object.entries(groupStandings).sort(([a], [b]) => a.localeCompare(b))

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <TournamentHeader
        tournament={tournament}
        canManage={canManage}
        isAuthenticated={isAuthenticated}
        isRegistered={isRegistered}
        isActionBusy={isActionBusy}
        onLogin={() => void login()}
        onRegister={handleRegister}
        onUnregister={handleUnregister}
        onStart={handleStart}
        onAdvancePlayoff={handleAdvancePlayoff}
        onDelete={handleDelete}
      />

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          {actionError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {tournament.status === 'REGISTRATION' && tournament.matches.length === 0 && (
            <section className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-8 text-center">
              <h2 className="text-base font-bold text-white">Registrace hráčů probíhá</h2>
              <p className="mt-1 text-sm text-slate-400">
                Po uzavření registrací a spuštění turnaje pořadatelem se zde zobrazí rozlosované
                zápasy a průběžné pořadí.
              </p>
            </section>
          )}

          {playoffMatches.length > 0 && (
            <TournamentBracketView
              title="Vyřazovací pavouk (Play-off)"
              stage="PLAYOFF"
              matches={playoffMatches}
              canManage={canManage}
              currentUserId={user?.id}
              openingSessionMatchId={openingSessionMatchId}
              onOpenSession={(m) => void handleOpenSession(m)}
              onEditResult={(m) => {
                setResultError(null)
                setEditingMatch(m)
              }}
            />
          )}

          {standings.length > 0 && (
            <TournamentStandingsTable title="Průběžná tabulka ligy" standings={standings} />
          )}

          {groupEntries.length > 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {groupEntries.map(([groupName, rows]) => (
                <TournamentStandingsTable
                  key={groupName}
                  title={`Tabulka — Skupina ${groupName}`}
                  standings={rows}
                  advancingCount={tournament.advancingPerGroup}
                />
              ))}
            </div>
          )}

          {leagueMatches.length > 0 && (
            <TournamentBracketView
              title="Zápasy ligy"
              stage="LEAGUE"
              matches={leagueMatches}
              canManage={canManage}
              currentUserId={user?.id}
              openingSessionMatchId={openingSessionMatchId}
              onOpenSession={(m) => void handleOpenSession(m)}
              onEditResult={(m) => {
                setResultError(null)
                setEditingMatch(m)
              }}
            />
          )}

          {groupMatches.length > 0 && (
            <TournamentBracketView
              title="Zápasy základních skupin"
              stage="GROUP"
              matches={groupMatches}
              canManage={canManage}
              currentUserId={user?.id}
              openingSessionMatchId={openingSessionMatchId}
              onOpenSession={(m) => void handleOpenSession(m)}
              onEditResult={(m) => {
                setResultError(null)
                setEditingMatch(m)
              }}
            />
          )}
        </div>

        <div className="lg:col-span-4">
          <TournamentParticipantsPanel
            participants={tournament.participants}
            status={tournament.status}
            canManage={canManage}
            isBusy={isActionBusy}
            onRemoveParticipant={handleRemoveParticipant}
          />
        </div>
      </div>

      <TournamentMatchResultModal
        match={editingMatch}
        isSaving={isSavingResult}
        errorMessage={resultError}
        onClose={() => setEditingMatch(null)}
        onSubmit={(matchId, payload) => void handleSaveMatchResult(matchId, payload)}
      />
    </main>
  )
}
