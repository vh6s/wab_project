import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { GameSession } from '../../types/api'
import { LockIcon, PlusCircleIcon, SwordsIcon } from '../icons'
import { Pagination } from '../ui/Pagination'

const TABLES_PAGE_SIZE = 6

interface GroupTablesTabProps {
  groupId: string
  sessions: GameSession[]
  isMember: boolean
  isLoading: boolean
  error: string | null
  onRetry: () => void
}

const STATUS_LABELS: Record<GameSession['status'], string> = {
  OPEN: 'Otevřený',
  FULL: 'Plně obsazeno',
  IN_PROGRESS: 'Probíhá',
  COMPLETED: 'Dokončeno',
  CANCELLED: 'Zrušeno',
}

export function GroupTablesTab({
  groupId,
  sessions,
  isMember,
  isLoading,
  error,
  onRetry,
}: GroupTablesTabProps) {
  const [activePage, setActivePage] = useState(1)
  const [pastPage, setPastPage] = useState(1)

  const activeSessions = sessions.filter(
    (session) => session.status !== 'COMPLETED' && session.status !== 'CANCELLED'
  )
  const pastSessions = sessions.filter(
    (session) => session.status === 'COMPLETED' || session.status === 'CANCELLED'
  )

  const activeTotalPages = Math.max(1, Math.ceil(activeSessions.length / TABLES_PAGE_SIZE))
  const safeActivePage = Math.min(activePage, activeTotalPages)
  const pagedActiveSessions = activeSessions.slice(
    (safeActivePage - 1) * TABLES_PAGE_SIZE,
    safeActivePage * TABLES_PAGE_SIZE
  )

  const pastTotalPages = Math.max(1, Math.ceil(pastSessions.length / TABLES_PAGE_SIZE))
  const safePastPage = Math.min(pastPage, pastTotalPages)
  const pagedPastSessions = pastSessions.slice(
    (safePastPage - 1) * TABLES_PAGE_SIZE,
    safePastPage * TABLES_PAGE_SIZE
  )

  return (
    <section aria-label="Herní stoly skupiny" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Herní stoly skupiny</h2>
          <p className="text-xs text-slate-400">
            Aktivní i odehrané partie založené členy této skupiny.
          </p>
        </div>

        {isMember && (
          <Link
            to="/sessions/new"
            search={{ groupId }}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
          >
            <PlusCircleIcon aria-hidden="true" className="h-4 w-4" />
            <span>Založit stůl</span>
          </Link>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200 space-y-2">
          <p>{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500/30"
          >
            Zkusit znovu
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((item) => (
            <div key={item} className="h-40 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-10 text-center space-y-3">
          <SwordsIcon aria-hidden="true" className="mx-auto h-9 w-9 text-slate-500" />
          <h3 className="text-base font-bold text-white">Zatím zde nejsou žádné herní stoly</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            {isMember
              ? 'Založte první stůl pro tuto skupinu a pozvěte spoluhráče ke hře.'
              : 'Připojte se ke skupině a založte nebo sledujte její herní stoly.'}
          </p>
          {isMember && (
            <Link
              to="/sessions/new"
              search={{ groupId }}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
            >
              <PlusCircleIcon aria-hidden="true" className="h-4 w-4" />
              <span>Založit první stůl</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {activeSessions.length > 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {pagedActiveSessions.map((session) => (
                  <GroupSessionCard key={session.id} session={session} />
                ))}
              </div>
              <Pagination
                currentPage={safeActivePage}
                totalPages={activeTotalPages}
                totalItems={activeSessions.length}
                pageSize={TABLES_PAGE_SIZE}
                onPageChange={setActivePage}
                ariaLabel="Stránkování aktivních stolů skupiny"
              />
            </div>
          )}

          {pastSessions.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Odehrané a ukončené stoly ({pastSessions.length})
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 opacity-80">
                {pagedPastSessions.map((session) => (
                  <GroupSessionCard key={session.id} session={session} />
                ))}
              </div>
              <Pagination
                currentPage={safePastPage}
                totalPages={pastTotalPages}
                totalItems={pastSessions.length}
                pageSize={TABLES_PAGE_SIZE}
                onPageChange={setPastPage}
                ariaLabel="Stránkování odehraných stolů skupiny"
              />
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function GroupSessionCard({ session }: { session: GameSession }) {
  const joinedCount = session._count?.participants ?? session.participants?.length ?? 1
  const formattedTime = new Date(session.startTime).toLocaleString('cs-CZ', {
    dateStyle: 'short',
    timeStyle: 'short',
  })

  return (
    <Link
      to="/sessions/$sessionId"
      params={{ sessionId: session.id }}
      className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5 transition-colors hover:border-amber-500/60"
    >
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-amber-400">{session.game?.title || 'Desková hra'}</span>
          <div className="flex items-center gap-1.5">
            {session.isPublic === false && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-300">
                <LockIcon aria-hidden="true" className="h-3 w-3" />
                Pro členy
              </span>
            )}
            <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-200">
              {STATUS_LABELS[session.status]}
            </span>
          </div>
        </div>

        <h3 className="text-lg font-bold text-white transition-colors group-hover:text-amber-400">
          {session.title}
        </h3>

        <div className="space-y-1 text-xs text-slate-300">
          <p>Termín: <span className="text-white">{formattedTime}</span></p>
          <p>
            Místo:{' '}
            <span className="text-white">
              {session.locationType === 'ONLINE' ? 'Online' : session.location || 'Osobní setkání'}
            </span>
          </p>
          <p>Hostitel: <span className="text-white">{session.host?.username}</span></p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
        <span className="font-bold text-emerald-400">
          {joinedCount} / {session.maxPlayers} hráčů
        </span>
        <span className="font-semibold text-amber-400 group-hover:underline">Otevřít stůl →</span>
      </div>
    </Link>
  )
}
