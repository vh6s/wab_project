import { useState, type FormEvent } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ChatPanel } from '../components/ChatPanel'
import { GroupMembersTab } from '../components/groups/GroupMembersTab'
import { GroupTablesTab } from '../components/groups/GroupTablesTab'
import { GroupTournamentsTab } from '../components/groups/GroupTournamentsTab'
import { LockIcon, PlusCircleIcon, SwordsIcon, TrophyIcon, UsersIcon } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { useGroupChat } from '../hooks/useGroupChat'
import { useGroupHub } from '../hooks/useGroupHub'

export const Route = createFileRoute('/community/$groupId')({
  component: GroupHubPage,
})

type GroupHubTab = 'chat' | 'tables' | 'tournaments' | 'members'

function GroupHubPage() {
  const { groupId } = Route.useParams()
  const { user, isAuthenticated, login } = useAuth()
  const [activeTab, setActiveTab] = useState<GroupHubTab>('tables')

  const hub = useGroupHub(groupId, isAuthenticated, user?.id)
  const groupChat = useGroupChat({
    groupId,
    isAuthenticated,
    isMember: hub.isMember,
  })

  if (hub.isLoadingGroup) {
    return (
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-44 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
        <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
      </main>
    )
  }

  if (hub.groupError || !hub.group) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-14 text-center space-y-4">
        <UsersIcon aria-hidden="true" className="mx-auto h-12 w-12 text-slate-500" />
        <h1 className="text-2xl font-bold text-white">Skupina nebyla nalezena</h1>
        <p className="text-sm text-slate-300">{hub.groupError}</p>
        <Link
          to="/community"
          className="inline-flex items-center rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
        >
          ← Zpět na přehled skupin
        </Link>
      </main>
    )
  }

  const { group } = hub
  const isPrivateLocked = group.visibility === 'PRIVATE' && !hub.isMember

  const handleSendMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void groupChat.sendMessage()
  }

  const tabs: Array<{ id: GroupHubTab; label: string; count?: number }> = [
    { id: 'tables', label: 'Herní stoly', count: isPrivateLocked ? undefined : hub.sessions.length },
    { id: 'tournaments', label: 'Turnaje', count: isPrivateLocked ? undefined : hub.tournaments.length },
    { id: 'chat', label: 'Skupinový chat' },
    { id: 'members', label: 'Členové', count: group._count.members },
  ]

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/community" className="inline-block text-sm font-semibold text-slate-400 hover:text-amber-400">
        ← Zpět na přehled skupin
      </Link>

      <header className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6 sm:p-8 space-y-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
                  group.visibility === 'PRIVATE'
                    ? 'bg-slate-700/70 text-slate-200'
                    : 'bg-amber-500/15 text-amber-400'
                }`}
              >
                {group.visibility === 'PRIVATE' && <LockIcon aria-hidden="true" className="h-3.5 w-3.5" />}
                {group.visibility === 'PRIVATE' ? 'Soukromá skupina' : 'Veřejná skupina'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-xs text-slate-300">
                <UsersIcon aria-hidden="true" className="h-3.5 w-3.5 text-amber-400" />
                {group._count.members} {group._count.members === 1 ? 'člen' : 'členů'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">{group.name}</h1>
            <p className="max-w-3xl whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
              {group.description || 'Tato skupina zatím nemá žádný popis.'}
            </p>
            <p className="text-xs text-slate-400">
              Vlastník skupiny: <span className="font-semibold text-slate-200">{group.owner.username}</span>
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:min-w-[240px]">
            {hub.isMember ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to="/sessions/new"
                    search={{ groupId: group.id }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
                  >
                    <SwordsIcon aria-hidden="true" className="h-4 w-4" />
                    <span>Založit stůl</span>
                  </Link>
                  <Link
                    to="/tournaments/new"
                    search={{ groupId: group.id }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20"
                  >
                    <TrophyIcon aria-hidden="true" className="h-4 w-4" />
                    <span>Vytvořit turnaj</span>
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={hub.requestLeave}
                  disabled={hub.isLeaving}
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
                >
                  {hub.isLeaving ? 'Opouštím skupinu…' : 'Opustit skupinu'}
                </button>
              </>
            ) : (
              <div className="space-y-2.5">
                {isAuthenticated && group.visibility === 'PRIVATE' && (
                  <div>
                    <label htmlFor="hub-group-passcode" className="sr-only">
                      Heslo skupiny
                    </label>
                    <input
                      id="hub-group-passcode"
                      type="password"
                      value={hub.passcode}
                      onChange={(event) => hub.setPasscode(event.target.value)}
                      placeholder="Zadejte heslo skupiny"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!isAuthenticated) {
                      void login(`${window.location.origin}/community/${group.id}`)
                    } else {
                      void hub.handleJoin()
                    }
                  }}
                  disabled={
                    hub.isJoining ||
                    hub.isCheckingMembership ||
                    (isAuthenticated && group.visibility === 'PRIVATE' && hub.passcode.length < 6)
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
                >
                  <PlusCircleIcon aria-hidden="true" className="h-4 w-4" />
                  <span>
                    {hub.isJoining
                      ? 'Připojuji…'
                      : isAuthenticated
                        ? 'Připojit se ke skupině'
                        : 'Přihlásit se a připojit'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

        {hub.actionError && (
          <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {hub.actionError}
          </p>
        )}
      </header>

      <nav aria-label="Sekce herní skupiny" className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
                : 'border border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-200'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[11px] font-bold text-slate-300">
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </nav>

      {isPrivateLocked && (activeTab === 'tables' || activeTab === 'tournaments') ? (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center space-y-2">
          <LockIcon aria-hidden="true" className="mx-auto h-9 w-9 text-amber-400" />
          <h2 className="text-lg font-bold text-white">Soukromý obsah skupiny</h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Herní stoly a turnaje této soukromé skupiny vidí pouze její členové. Připojte se výše pomocí hesla skupiny.
          </p>
        </section>
      ) : activeTab === 'tables' ? (
        <GroupTablesTab
          groupId={group.id}
          sessions={hub.sessions}
          isMember={hub.isMember}
          isLoading={hub.isLoadingSessions}
          error={hub.sessionsError}
          onRetry={() => void hub.loadSessions()}
        />
      ) : activeTab === 'tournaments' ? (
        <GroupTournamentsTab
          groupId={group.id}
          tournaments={hub.tournaments}
          isMember={hub.isMember}
          isLoading={hub.isLoadingTournaments}
          error={hub.tournamentsError}
          onRetry={() => void hub.loadTournaments()}
        />
      ) : activeTab === 'chat' ? (
        isAuthenticated && hub.isMember ? (
          <ChatPanel
            title="Skupinový chat"
            messages={groupChat.messages}
            currentUserId={user?.id}
            messageDraft={groupChat.messageDraft}
            onDraftChange={groupChat.setMessageDraft}
            onSubmit={handleSendMessage}
            inputId="group-hub-chat-input"
            isWritable={!groupChat.isLoading}
            isLoading={groupChat.isLoading}
            isSending={groupChat.isSending}
            error={groupChat.error}
            emptyMessage="Zatím zde nejsou žádné zprávy. Začněte konverzaci nebo založte herní stůl!"
            disabledMessage="Načítání chatu…"
            className="h-[520px]"
          />
        ) : (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center space-y-2">
            <UsersIcon aria-hidden="true" className="mx-auto h-9 w-9 text-slate-500" />
            <h2 className="text-lg font-bold text-white">Skupinový chat</h2>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              Skupinový chat je dostupný pouze členům skupiny. Připojte se výše a zapojte se do konverzace.
            </p>
          </section>
        )
      ) : (
        <GroupMembersTab
          groupId={group.id}
          members={hub.members}
          currentUserId={user?.id}
          isOwner={hub.isOwner}
          isMember={hub.isMember}
          isLoading={hub.isLoadingMembers}
          error={hub.membersError}
          onChanged={hub.refreshAll}
        />
      )}

      {hub.isConfirmDeleteOpen && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="leave-delete-group-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md space-y-5 rounded-2xl border border-rose-500/40 bg-slate-900 p-6 shadow-2xl">
            <div className="space-y-2">
              <h2 id="leave-delete-group-title" className="text-lg font-extrabold text-white">
                Opustit a smazat skupinu?
              </h2>
              <p className="text-sm leading-relaxed text-slate-300">
                Jste posledním členem skupiny „{group.name}“. Jejím opuštěním bude skupina smazána.
                Odehrané partie a turnajové statistiky zůstanou zachovány.
              </p>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={hub.isLeaving}
                onClick={() => hub.setIsConfirmDeleteOpen(false)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Zrušit
              </button>
              <button
                type="button"
                disabled={hub.isLeaving}
                onClick={() => void hub.performLeave()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-500"
              >
                {hub.isLeaving ? 'Mažu skupinu…' : 'Ano, opustit a smazat'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
