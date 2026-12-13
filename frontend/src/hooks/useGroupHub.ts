import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type {
  GameGroup,
  GameSession,
  GroupMemberItem,
  MyGroupsResponse,
} from '../types/api'
import type { Tournament } from '../types/tournament'

export function useGroupHub(groupId: string, isAuthenticated: boolean, currentUserId?: string) {
  const navigate = useNavigate()
  const [group, setGroup] = useState<GameGroup | null>(null)
  const [isLoadingGroup, setIsLoadingGroup] = useState(true)
  const [groupError, setGroupError] = useState<string | null>(null)

  const [isMember, setIsMember] = useState(false)
  const [isCheckingMembership, setIsCheckingMembership] = useState(false)
  const [passcode, setPasscode] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)
  const [isJoining, setIsJoining] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false)

  const [sessions, setSessions] = useState<GameSession[]>([])
  const [isLoadingSessions, setIsLoadingSessions] = useState(false)
  const [sessionsError, setSessionsError] = useState<string | null>(null)

  const [tournaments, setTournaments] = useState<Tournament[]>([])
  const [isLoadingTournaments, setIsLoadingTournaments] = useState(false)
  const [tournamentsError, setTournamentsError] = useState<string | null>(null)

  const [members, setMembers] = useState<GroupMemberItem[]>([])
  const [isLoadingMembers, setIsLoadingMembers] = useState(false)
  const [membersError, setMembersError] = useState<string | null>(null)

  const loadGroup = useCallback(async () => {
    setIsLoadingGroup(true)
    setGroupError(null)
    try {
      const res = await api.get<{ group: GameGroup }>(`/groups/${groupId}`)
      setGroup(res.group)
    } catch (err: unknown) {
      setGroup(null)
      setGroupError(
        err instanceof ApiError && err.status === 404
          ? 'Tuto herní skupinu se nepodařilo najít.'
          : 'Nepodařilo se načíst detail herní skupiny. Zkuste to prosím znovu.'
      )
    } finally {
      setIsLoadingGroup(false)
    }
  }, [groupId])

  const loadMembership = useCallback(async () => {
    if (!isAuthenticated) {
      setIsMember(false)
      setIsCheckingMembership(false)
      return
    }
    setIsCheckingMembership(true)
    try {
      const res = await api.get<MyGroupsResponse>('/groups/my')
      setIsMember(res.groups.some((entry) => entry.group.id === groupId))
    } catch {
      setIsMember(false)
    } finally {
      setIsCheckingMembership(false)
    }
  }, [groupId, isAuthenticated])

  const loadSessions = useCallback(async () => {
    if (!group) return
    if (group.visibility === 'PRIVATE' && !isMember) {
      setSessions([])
      setSessionsError(null)
      return
    }
    setIsLoadingSessions(true)
    setSessionsError(null)
    try {
      const res = await api.get<{ sessions: GameSession[] }>(`/groups/${groupId}/sessions`)
      setSessions(res.sessions)
    } catch {
      setSessions([])
      setSessionsError('Nepodařilo se načíst herní stoly skupiny.')
    } finally {
      setIsLoadingSessions(false)
    }
  }, [group, groupId, isMember])

  const loadTournaments = useCallback(async () => {
    if (!group) return
    if (group.visibility === 'PRIVATE' && !isMember) {
      setTournaments([])
      setTournamentsError(null)
      return
    }
    setIsLoadingTournaments(true)
    setTournamentsError(null)
    try {
      const res = await api.get<{ tournaments: Tournament[] }>(`/groups/${groupId}/tournaments`)
      setTournaments(res.tournaments)
    } catch {
      setTournaments([])
      setTournamentsError('Nepodařilo se načíst turnaje skupiny.')
    } finally {
      setIsLoadingTournaments(false)
    }
  }, [group, groupId, isMember])

  const loadMembers = useCallback(async () => {
    if (!isAuthenticated || !isMember) {
      setMembers([])
      setMembersError(null)
      return
    }
    setIsLoadingMembers(true)
    setMembersError(null)
    try {
      const res = await api.get<{ members: GroupMemberItem[] }>(`/groups/${groupId}/members`)
      setMembers(res.members)
    } catch {
      setMembers([])
      setMembersError('Nepodařilo se načíst seznam členů.')
    } finally {
      setIsLoadingMembers(false)
    }
  }, [groupId, isAuthenticated, isMember])

  useEffect(() => {
    void loadGroup()
  }, [loadGroup])

  useEffect(() => {
    void loadMembership()
  }, [loadMembership])

  useEffect(() => {
    void loadSessions()
    void loadTournaments()
  }, [loadSessions, loadTournaments])

  useEffect(() => {
    void loadMembers()
  }, [loadMembers])

  const handleJoin = async () => {
    if (!group) return
    setActionError(null)
    setIsJoining(true)
    try {
      await api.post(`/groups/${group.id}/join`, {
        ...(group.visibility === 'PRIVATE' ? { passcode } : {}),
      })
      setPasscode('')
      setIsMember(true)
      await loadGroup()
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 403 && group.visibility === 'PRIVATE') {
        setActionError('Heslo skupiny není správné. Zkuste to prosím znovu.')
      } else if (err instanceof ApiError && err.status === 409) {
        setIsMember(true)
      } else {
        setActionError('Nepodařilo se připojit ke skupině. Zkuste to prosím znovu.')
      }
    } finally {
      setIsJoining(false)
    }
  }

  const performLeave = async () => {
    if (!group) return
    setActionError(null)
    setIsLeaving(true)
    try {
      const res = await api.post<{ groupDeleted: boolean }>(`/groups/${group.id}/leave`, {})
      setIsConfirmDeleteOpen(false)
      if (res.groupDeleted) {
        await navigate({ to: '/community' })
        return
      }
      setIsMember(false)
      await loadGroup()
    } catch {
      setIsConfirmDeleteOpen(false)
      setActionError('Nepodařilo se opustit skupinu. Zkuste to prosím znovu.')
    } finally {
      setIsLeaving(false)
    }
  }

  const requestLeave = () => {
    if ((group?._count.members ?? 0) <= 1) {
      setIsConfirmDeleteOpen(true)
      return
    }
    void performLeave()
  }

  const refreshAll = () => {
    void loadGroup()
    void loadMembership()
    void loadMembers()
    void loadSessions()
    void loadTournaments()
  }

  const isOwner = Boolean(group && currentUserId && group.ownerId === currentUserId)

  return {
    group,
    isLoadingGroup,
    groupError,
    isMember,
    isOwner,
    isCheckingMembership,
    passcode,
    setPasscode,
    actionError,
    isJoining,
    isLeaving,
    isConfirmDeleteOpen,
    setIsConfirmDeleteOpen,
    sessions,
    isLoadingSessions,
    sessionsError,
    loadSessions,
    tournaments,
    isLoadingTournaments,
    tournamentsError,
    loadTournaments,
    members,
    isLoadingMembers,
    membersError,
    handleJoin,
    requestLeave,
    performLeave,
    refreshAll,
  }
}
