import { useState } from 'react'
import { api, ApiError } from '../../lib/api'
import type { GroupMemberItem } from '../../types/api'
import { UserIcon, UsersIcon } from '../icons'
import { Pagination } from '../ui/Pagination'

const MEMBERS_PAGE_SIZE = 12

interface GroupMembersTabProps {
  groupId: string
  members: GroupMemberItem[]
  currentUserId?: string
  isOwner: boolean
  isMember: boolean
  isLoading: boolean
  error: string | null
  onChanged: () => void
}

export function GroupMembersTab({
  groupId,
  members,
  currentUserId,
  isOwner,
  isMember,
  isLoading,
  error,
  onChanged,
}: GroupMembersTabProps) {
  const [busyUserId, setBusyUserId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [page, setPage] = useState(1)

  const totalPages = Math.max(1, Math.ceil(members.length / MEMBERS_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedMembers = members.slice(
    (safePage - 1) * MEMBERS_PAGE_SIZE,
    safePage * MEMBERS_PAGE_SIZE
  )

  const handleRemoveMember = async (targetUserId: string) => {
    setActionError(null)
    setBusyUserId(targetUserId)
    try {
      await api.delete(`/groups/${groupId}/members/${targetUserId}`)
      onChanged()
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiError ? err.message : 'Člena se nepodařilo odebrat. Zkuste to prosím znovu.'
      )
    } finally {
      setBusyUserId(null)
    }
  }

  const handleTransferOwnership = async (newOwnerId: string) => {
    setActionError(null)
    setBusyUserId(newOwnerId)
    try {
      await api.patch(`/groups/${groupId}/ownership`, { newOwnerId })
      onChanged()
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiError ? err.message : 'Vlastnictví se nepodařilo převést. Zkuste to prosím znovu.'
      )
    } finally {
      setBusyUserId(null)
    }
  }

  if (!isMember) {
    return (
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center space-y-2">
        <UsersIcon aria-hidden="true" className="mx-auto h-9 w-9 text-slate-500" />
        <h2 className="text-base font-bold text-white">Seznam členů</h2>
        <p className="text-sm text-slate-400">
          Seznam členů je dostupný po připojení ke skupině.
        </p>
      </section>
    )
  }

  return (
    <section aria-label="Členové skupiny" className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-white">Členové skupiny ({members.length})</h2>
        <p className="text-xs text-slate-400">
          Hráči, kteří jsou součástí této herní skupiny.
        </p>
      </div>

      {(error || actionError) && (
        <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
          {actionError ?? error}
        </p>
      )}

      {isLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-16 animate-pulse rounded-xl border border-slate-800 bg-slate-900" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <ul className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
            {pagedMembers.map((member) => {
            const isSelf = member.userId === currentUserId
            const joinedDate = new Date(member.joinedAt).toLocaleDateString('cs-CZ', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })

            return (
              <li
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {member.user.avatarUrl ? (
                    <img
                      src={member.user.avatarUrl}
                      alt={member.user.username}
                      className="h-10 w-10 shrink-0 rounded-full border border-slate-700 object-cover"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-slate-300">
                      <UserIcon aria-hidden="true" className="h-5 w-5" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold text-white">
                        {member.user.username}
                        {isSelf ? ' (Vy)' : ''}
                      </span>
                      {member.role === 'OWNER' && (
                        <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                          Vlastník
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">Členem od {joinedDate}</p>
                  </div>
                </div>

                {isOwner && !isSelf && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyUserId === member.userId}
                      onClick={() => void handleTransferOwnership(member.userId)}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-amber-500/60 hover:text-amber-300 disabled:opacity-50"
                    >
                      Předat vlastnictví
                    </button>
                    <button
                      type="button"
                      disabled={busyUserId === member.userId}
                      onClick={() => void handleRemoveMember(member.userId)}
                      className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      Odebrat
                    </button>
                  </div>
                )}
              </li>
            )
          })}
          </ul>
          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={members.length}
            pageSize={MEMBERS_PAGE_SIZE}
            onPageChange={setPage}
            ariaLabel="Stránkování členů skupiny"
          />
        </div>
      )}
    </section>
  )
}
