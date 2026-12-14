import { useState, useEffect, useCallback } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { GroupBadge } from '../components/groups/GroupBadge'
import { SwordsIcon, PlusCircleIcon, SearchIcon, UsersIcon } from '../components/icons'
import { Pagination } from '../components/ui/Pagination'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../lib/api'
import type { GameSession } from '../types/api'

export const Route = createFileRoute('/sessions/')({ component: SessionsIndexPage })

const PAGE_SIZE = 12

const EXPERIENCE_LABELS: Record<string, string> = {
  ALL: 'Všichni hráči',
  BEGINNER: 'Začátečníci',
  EXPERIENCED: 'Pokročilí',
  COMPETITIVE: 'Turnajoví',
}

function SessionsIndexPage() {
  const { isAuthenticated } = useAuth()
  const [sessions, setSessions] = useState<GameSession[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [scope, setScope] = useState<'all' | 'my-groups'>('all')
  const [locationType, setLocationType] = useState<string>('ALL')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchSessions = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await api.get<
        | {
            count?: number
            sessions?: GameSession[]
            pagination?: { total: number; limit: number; offset: number; hasMore: boolean }
          }
        | GameSession[]
      >('/sessions', {
        locationType: locationType === 'ALL' ? undefined : locationType,
        scope: scope === 'my-groups' ? 'my-groups' : undefined,
        search: search.trim() || undefined,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      })

      if (Array.isArray(response)) {
        setSessions(response)
        setTotal(response.length)
      } else {
        const items = response?.sessions ?? []
        setSessions(items)
        setTotal(response?.pagination?.total ?? response?.count ?? items.length)
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('Nepodařilo se načíst herní stoly. Zkontrolujte prosím připojení k síti.')
      }
      setSessions([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [locationType, page, scope, search])

  useEffect(() => {
    const timer = setTimeout(() => void fetchSessions(), 200)
    return () => clearTimeout(timer)
  }, [fetchSessions])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Otevřené herní stoly</h1>
          <p className="text-sm text-slate-300">
            Připojte se k rozehrané partii nebo založte nový stůl pro přátele.
          </p>
        </div>

        <Link
          to="/sessions/new"
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
        >
          <PlusCircleIcon className="h-4 w-4" />
          <span>Založit nový stůl</span>
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtr podle místa hraní">
          {isAuthenticated && (
            <button
              type="button"
              aria-pressed={scope === 'my-groups'}
              onClick={() => {
                setScope((current) => (current === 'my-groups' ? 'all' : 'my-groups'))
                setPage(1)
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                scope === 'my-groups'
                  ? 'bg-amber-500/20 border border-amber-400 text-amber-300 font-bold'
                  : 'border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <UsersIcon aria-hidden="true" className="h-4 w-4" />
              <span>Moje skupiny</span>
            </button>
          )}
          {[
            { id: 'ALL', label: 'Všechny stoly' },
            { id: 'OFFLINE', label: 'Osobní setkání' },
            { id: 'ONLINE', label: 'Online' },
          ].map((item) => {
            const isActive = locationType === item.id
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setLocationType(item.id)
                  setPage(1)
                }}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor="sessions-search" className="sr-only">
            Hledat herní stůl podle hry nebo města
          </label>
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="sessions-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Hledat podle hry nebo města..."
            className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-400 focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-5 text-rose-200 space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={fetchSessions}
            className="rounded-lg bg-rose-500/20 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500/30 transition-colors"
          >
            Zkusit znovu
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-52 rounded-2xl border border-slate-800 bg-slate-900 p-6 animate-pulse" />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && sessions.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center space-y-3">
          <SwordsIcon className="mx-auto h-10 w-10 text-slate-500" />
          <h2 className="text-lg font-bold text-white">Žádný otevřený stůl</h2>
          <p className="text-sm text-slate-300 max-w-md mx-auto">
            {search
              ? 'Zadanému vyhledávání neodpovídá žádný herní stůl.'
              : 'Momentálně není otevřený žádný herní stůl. Založte první partii.'}
          </p>
          <div className="pt-2">
            <Link
              to="/sessions/new"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              <PlusCircleIcon className="h-4 w-4" />
              <span>Založit stůl</span>
            </Link>
          </div>
        </div>
      )}

      {/* Sessions Grid */}
      {!loading && !error && sessions.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {sessions.map((session) => {
            const joinedCount = session.participants?.length || 1
            const formattedTime = new Date(session.startTime).toLocaleString('cs-CZ', {
              dateStyle: 'short',
              timeStyle: 'short',
            })

            return (
              <Link
                key={session.id}
                to="/sessions/$sessionId"
                params={{ sessionId: session.id }}
                className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900 p-6 hover:border-amber-500/60 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                    <span className="font-semibold text-amber-400">
                      {session.game?.title || 'Desková hra'}
                    </span>
                    <span className="rounded-lg bg-slate-800 px-2.5 py-1">{formattedTime}</span>
                  </div>

                  <h2 className="text-xl font-bold text-white group-hover:text-amber-400 transition-colors">
                    {session.title}
                  </h2>

                  {session.group && (
                    <div>
                      <GroupBadge
                        group={session.group}
                        isMembersOnly={session.isPublic === false}
                        asLink={false}
                      />
                    </div>
                  )}

                  <div className="space-y-1 text-sm text-slate-300">
                    <p>
                      Místo:{' '}
                      <span className="text-white">
                        {session.locationType === 'ONLINE' ? 'Online' : session.location || 'Osobní setkání'}
                      </span>
                    </p>
                    <p>
                      Hostitel: <span className="text-white">{session.host?.username || 'Hráč'}</span>
                    </p>
                    <p>
                      Úroveň:{' '}
                      <span className="text-white">
                        {EXPERIENCE_LABELS[session.experienceLevel] || 'Všichni hráči'}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between text-sm">
                  <span className="font-bold text-emerald-400">
                    {joinedCount} / {session.maxPlayers} hráčů
                  </span>
                  <span className="font-semibold text-amber-400 group-hover:underline">
                    Otevřít stůl →
                  </span>
                </div>
              </Link>
            )
          })}
          </div>

          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={total}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            ariaLabel="Stránkování herních stolů"
          />
        </>
      )}
    </div>
  )
}
