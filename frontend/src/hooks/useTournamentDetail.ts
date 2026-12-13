import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ApiError, api } from '../lib/api'
import type {
  MatchSessionResponse,
  RecordMatchResultPayload,
  TournamentDetailResponse,
  TournamentMatch,
} from '../types/tournament'

/**
 * Manages loading, registration, progression, session launch, and match result state
 * for the tournament detail page.
 */
export function useTournamentDetail(tournamentId: string) {
  const navigate = useNavigate()

  const [detail, setDetail] = useState<TournamentDetailResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [restrictedGroup, setRestrictedGroup] = useState<{ id: string; name: string } | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [isActionBusy, setIsActionBusy] = useState(false)
  const [openingSessionMatchId, setOpeningSessionMatchId] = useState<string | null>(null)

  const [editingMatch, setEditingMatch] = useState<TournamentMatch | null>(null)
  const [isSavingResult, setIsSavingResult] = useState(false)
  const [resultError, setResultError] = useState<string | null>(null)

  const loadDetail = useCallback(async () => {
    setIsLoading(true)
    setLoadError(null)
    setRestrictedGroup(null)
    try {
      const data = await api.get<TournamentDetailResponse>(`/tournaments/${tournamentId}`)
      setDetail(data)
    } catch (err) {
      if (err instanceof ApiError && err.code === 'GROUP_MEMBERS_ONLY' && err.group) {
        setRestrictedGroup(err.group)
      } else {
        setLoadError(
          err instanceof ApiError
            ? err.message
            : 'Turnaj se nepodařilo načíst. Zkontrolujte připojení a zkuste to znovu.'
        )
      }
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

  const startEditingResult = (match: TournamentMatch) => {
    setResultError(null)
    setEditingMatch(match)
  }

  const closeEditingResult = () => {
    setEditingMatch(null)
  }

  return {
    detail,
    isLoading,
    loadError,
    restrictedGroup,
    actionError,
    isActionBusy,
    openingSessionMatchId,
    editingMatch,
    isSavingResult,
    resultError,
    loadDetail,
    handleRegister,
    handleUnregister,
    handleRemoveParticipant,
    handleStart,
    handleAdvancePlayoff,
    handleDelete,
    handleOpenSession,
    handleSaveMatchResult,
    startEditingResult,
    closeEditingResult,
  }
}
