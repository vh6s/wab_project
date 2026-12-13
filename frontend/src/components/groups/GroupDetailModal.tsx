import { useEffect, useState, type FormEvent } from 'react'
import { LockIcon, UserIcon, UsersIcon, XIcon } from '../icons'
import { ChatPanel } from '../ChatPanel'
import { useAuth } from '../../context/AuthContext'
import { api, ApiError } from '../../lib/api'
import { useGroupChat } from '../../hooks/useGroupChat'
import type { GameGroup, MyGroupsResponse } from '../../types/api'

interface GroupDetailModalProps {
  group: GameGroup
  onClose: () => void
  onJoined: () => void
  onLeft?: (groupDeleted: boolean) => void
}

export function GroupDetailModal({ group, onClose, onJoined, onLeft }: GroupDetailModalProps) {
  const { user, isAuthenticated, login } = useAuth()
  const [passcode, setPasscode] = useState('')
  const [memberCount, setMemberCount] = useState(group._count.members)
  const [isMember, setIsMember] = useState(false)
  const [isCheckingMembership, setIsCheckingMembership] = useState(false)
  const [membershipCheckKey, setMembershipCheckKey] = useState(0)
  const [membershipError, setMembershipError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false)
  const [hasAvatarError, setHasAvatarError] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const groupChat = useGroupChat({
    groupId: group.id,
    isAuthenticated,
    isMember,
  })

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || isSubmitting || isLeaving) return
      if (isConfirmDeleteOpen) {
        setIsConfirmDeleteOpen(false)
        return
      }
      onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isConfirmDeleteOpen, isLeaving, isSubmitting, onClose])

  useEffect(() => {
    let isActive = true
    if (!isAuthenticated) {
      setIsMember(false)
      setIsCheckingMembership(false)
      setMembershipError(null)
      return () => {
        isActive = false
      }
    }

    setIsCheckingMembership(true)
    setMembershipError(null)
    api
      .get<MyGroupsResponse>('/groups/my')
      .then((response) => {
        if (isActive) {
          setIsMember(response.groups.some((membership) => membership.group.id === group.id))
        }
      })
      .catch(() => {
        if (isActive) {
          setMembershipError('Nepodařilo se ověřit členství ve skupině.')
        }
      })
      .finally(() => {
        if (isActive) {
          setIsCheckingMembership(false)
        }
      })

    return () => {
      isActive = false
    }
  }, [group.id, isAuthenticated, membershipCheckKey])

  useEffect(() => {
    if (groupChat.accessRevoked) {
      if (isMember) {
        setMemberCount((count) => Math.max(0, count - 1))
      }
      setIsMember(false)
      setMembershipError('Vaše členství ve skupině skončilo a chat již není dostupný.')
    }
  }, [groupChat.accessRevoked, isMember])

  const handleJoin = async () => {
    if (!isAuthenticated) {
      try {
        await login()
      } catch {
        setError('Nepodařilo se zahájit přihlášení. Zkuste to prosím znovu.')
      }
      return
    }

    setError(null)
    setIsSubmitting(true)

    try {
      await api.post(`/groups/${group.id}/join`, {
        ...(group.visibility === 'PRIVATE' ? { passcode } : {}),
      })
      setMemberCount((count) => count + 1)
      setIsMember(true)
      onJoined()
    } catch (err: unknown) {
      if (
        err instanceof ApiError &&
        err.status === 403 &&
        group.visibility === 'PRIVATE' &&
        err.message.includes('private group')
      ) {
        setError('Heslo není správné. Zkuste to znovu.')
      } else if (err instanceof ApiError && err.status === 409) {
        setIsMember(true)
        setError(null)
      } else if (err instanceof ApiError && err.status === 401) {
        setError('Přihlášení vypršelo. Přihlaste se znovu a opakujte akci.')
      } else if (err instanceof ApiError && err.status === 403) {
        setError('Ke skupině se nyní nemůžete připojit.')
      } else if (err instanceof ApiError && err.status === 404) {
        setError('Tuto skupinu se nepodařilo najít. Obnovte seznam skupin a zkuste to znovu.')
      } else {
        setError('Nepodařilo se připojit ke skupině. Zkuste to prosím znovu.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const performLeave = async () => {
    setError(null)
    setIsLeaving(true)
    try {
      const response = await api.post<{ message: string; groupDeleted: boolean }>(
        `/groups/${group.id}/leave`,
        {}
      )
      setIsConfirmDeleteOpen(false)
      if (response.groupDeleted) {
        onLeft?.(true)
        onClose()
        return
      }
      setMemberCount((count) => Math.max(0, count - 1))
      setIsMember(false)
      onLeft?.(false)
    } catch (err: unknown) {
      setIsConfirmDeleteOpen(false)
      if (err instanceof ApiError && err.status === 401) {
        setError('Přihlášení vypršelo. Přihlaste se znovu a opakujte akci.')
      } else if (err instanceof ApiError && err.status === 404) {
        setIsMember(false)
        onLeft?.(false)
      } else {
        setError('Nepodařilo se opustit skupinu. Zkuste to prosím znovu.')
      }
    } finally {
      setIsLeaving(false)
    }
  }

  const handleLeaveClick = () => {
    if (memberCount <= 1) {
      setIsConfirmDeleteOpen(true)
      return
    }
    void performLeave()
  }

  const createdDate = new Date(group.createdAt).toLocaleDateString('cs-CZ', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  const handleSendChatMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void groupChat.sendMessage()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="group-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/80 p-2 sm:p-4 backdrop-blur-sm"
    >
      <div className="my-auto max-h-[92dvh] w-full max-w-6xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-4 sm:p-8 shadow-2xl">
        <div className="mb-6 flex items-start justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="space-y-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
                group.visibility === 'PRIVATE'
                  ? 'bg-slate-700/70 text-slate-200'
                  : 'bg-amber-500/15 text-amber-400'
              }`}
            >
              {group.visibility === 'PRIVATE' && (
                <LockIcon aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              {group.visibility === 'PRIVATE' ? 'Soukromá skupina' : 'Veřejná skupina'}
            </span>
            <h2 id="group-detail-title" className="text-2xl font-extrabold text-white sm:text-3xl">
              {group.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            autoFocus
            aria-label="Zavřít detail skupiny"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:opacity-50"
          >
            <XIcon aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div className="space-y-6">
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">Popis</h3>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                {group.description || 'Tato skupina zatím nemá žádný popis.'}
              </p>
            </section>

            <div className="grid gap-4 sm:grid-cols-2">
              <section>
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">Počet členů</h3>
                <p className="mt-1.5 inline-flex items-center gap-2 text-lg font-semibold text-white">
                  <UsersIcon aria-hidden="true" className="h-5 w-5 text-amber-400" />
                  {memberCount} {memberCount === 1 ? 'člen' : 'členů'}
                </p>
              </section>

              <section>
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">Vytvořeno</h3>
                <p className="mt-1.5 text-sm font-medium text-slate-200">{createdDate}</p>
              </section>
            </div>

            <aside className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950 p-4">
              {group.owner.avatarUrl && !hasAvatarError ? (
                <img
                  src={group.owner.avatarUrl}
                  alt={`Profilový obrázek uživatele ${group.owner.username}`}
                  onError={() => setHasAvatarError(true)}
                  className="h-16 w-16 rounded-full border border-slate-700 object-cover"
                />
              ) : (
                <span className="flex h-16 w-16 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-slate-300">
                  <UserIcon aria-hidden="true" className="h-8 w-8" />
                </span>
              )}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Vlastník skupiny
                </p>
                <p className="mt-1 text-sm font-bold text-white">{group.owner.username}</p>
              </div>
            </aside>

            <section className="space-y-3 border-t border-slate-800 pt-5">
              {isAuthenticated && group.visibility === 'PRIVATE' && !isMember && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="group-join-passcode"
                    className="block text-sm font-medium text-slate-200"
                  >
                    Heslo skupiny
                  </label>
                  <input
                    id="group-join-passcode"
                    type="password"
                    required
                    minLength={6}
                    maxLength={128}
                    autoComplete="current-password"
                    value={passcode}
                    onChange={(event) => setPasscode(event.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                    placeholder="Zadejte heslo skupiny"
                  />
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200"
                >
                  {error}
                </p>
              )}

              {isMember ? (
                <div className="space-y-2.5">
                  <p
                    role="status"
                    className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-center text-sm font-semibold text-emerald-200"
                  >
                    Jste členem této skupiny.
                  </p>
                  <button
                    type="button"
                    onClick={handleLeaveClick}
                    disabled={isLeaving || isSubmitting}
                    className="w-full rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isLeaving ? 'Opouštím skupinu…' : 'Opustit skupinu'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleJoin()}
                  disabled={
                    isSubmitting ||
                    isCheckingMembership ||
                    (isAuthenticated && group.visibility === 'PRIVATE' && passcode.length < 6)
                  }
                  className="w-full rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting
                    ? 'Připojuji...'
                    : isAuthenticated
                      ? 'Připojit se ke skupině'
                      : 'Přihlásit se a připojit'}
                </button>
              )}
            </section>
          </div>

          <div className="min-h-[400px] lg:min-h-[480px]">
            {isAuthenticated && isMember ? (
              <ChatPanel
                title="Skupinový chat"
                messages={groupChat.messages}
                currentUserId={user?.id}
                messageDraft={groupChat.messageDraft}
                onDraftChange={groupChat.setMessageDraft}
                onSubmit={handleSendChatMessage}
                inputId="group-chat-message-input"
                isWritable={!groupChat.isLoading}
                isLoading={groupChat.isLoading}
                isSending={groupChat.isSending}
                error={groupChat.error}
                emptyMessage="Zatím zde nejsou žádné zprávy. Začněte konverzaci!"
                disabledMessage="Načítání chatu..."
                className="h-[400px] lg:h-[480px]"
              />
            ) : (
              <section className="flex h-full min-h-[400px] flex-col items-center justify-center rounded-2xl border border-slate-800 bg-[#0d111a] p-6 text-center">
                <UsersIcon aria-hidden="true" className="h-10 w-10 text-slate-500" />
                <h3 className="mt-3 text-lg font-bold text-white">Skupinový chat</h3>
                {isCheckingMembership ? (
                  <p className="mt-2 text-sm text-slate-400">Ověřuji členství ve skupině...</p>
                ) : membershipError ? (
                  <div className="mt-3 space-y-3">
                    <p role="alert" className="text-sm text-rose-200">{membershipError}</p>
                    <button
                      type="button"
                      onClick={() => setMembershipCheckKey((current) => current + 1)}
                      className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800"
                    >
                      Zkusit znovu
                    </button>
                  </div>
                ) : (
                  <p className="mt-2 max-w-sm text-sm text-slate-400">
                    {isAuthenticated
                      ? 'Chat je dostupný pouze členům skupiny. Připojte se, abyste mohli psát a číst zprávy.'
                      : 'Přihlaste se a připojte ke skupině, abyste mohli používat skupinový chat.'}
                  </p>
                )}
              </section>
            )}
          </div>
        </div>
      </div>

      {isConfirmDeleteOpen && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="leave-delete-group-title"
          aria-describedby="leave-delete-group-description"
          className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md space-y-5 rounded-2xl border border-rose-500/40 bg-slate-900 p-6 shadow-2xl">
            <div className="space-y-2">
              <h3 id="leave-delete-group-title" className="text-lg font-extrabold text-white">
                Opustit a smazat skupinu?
              </h3>
              <p id="leave-delete-group-description" className="text-sm leading-relaxed text-slate-300">
                Jste posledním členem této skupiny. Pokud skupinu opustíte, bude skupina „{group.name}“
                trvale smazána včetně všech zpráv. Opravdu chcete pokračovat?
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                disabled={isLeaving}
                onClick={() => setIsConfirmDeleteOpen(false)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
              >
                Zrušit
              </button>
              <button
                type="button"
                disabled={isLeaving}
                onClick={() => void performLeave()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-500 disabled:opacity-50"
              >
                {isLeaving ? 'Mažu skupinu…' : 'Ano, opustit a smazat'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
