import { useState, useEffect, useCallback } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { SwordsIcon, PlusCircleIcon, SearchIcon } from '../components/icons'
import { api, ApiError } from '../lib/api'
import type { GameSession } from '../types/api'

export const Route = createFileRoute('/sessions/')({ component: SessionsIndexPage })

function SessionsIndexPage() {
  const [sessions, setSessions] = useState<GameSession[]>([])
  const [locationType, setLocationType] = useState<string>('ALL')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchSessions = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await api.get<{ count?: number; sessions?: GameSession[] } | GameSession[]>('/sessions', {
        locationType: locationType === 'ALL' ? undefined : locationType,
      })

      const items = Array.isArray(response) ? response : (response?.sessions ?? [])
      setSessions(items)
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('Nepodařilo se načíst herní sezení. Zkontrolujte připojení k síti.')
      }
      setSessions([])
    } finally {
      setLoading(false)
    }
  }, [locationType])

  useEffect(() => {
    fetchSessions()
  }, [fetchSessions])

  const filteredSessions = sessions.filter((s) => {
    if (s.status === 'COMPLETED' || s.status === 'CANCELLED') return false
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      s.title.toLowerCase().includes(q) ||
      s.game?.title?.toLowerCase().includes(q) ||
      (s.location && s.location.toLowerCase().includes(q))
    )
  })

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <SwordsIcon className="h-4 w-4" />
            Herní lobby & Matchmaking
          </div>
          <h1 className="text-3xl font-black text-white mt-1">Otevřená herní sezení</h1>
          <p className="text-sm text-slate-400 mt-1">
            Připojte se k hernímu stolu nebo založte nové sezení pro svou herní partu.
          </p>
        </div>

        <Link
          to="/sessions/new"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:from-amber-400 hover:to-amber-500 transition-all self-start sm:self-auto"
        >
          <PlusCircleIcon className="h-4 w-4" />
          <span>Založit nové sezení</span>
        </Link>
      </div>

      {/* Error state */}
      {error && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-red-300 space-y-2">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={fetchSessions}
            className="rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-500/30 transition-colors"
          >
            Zkusit znovu
          </button>
        </div>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLocationType('ALL')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              locationType === 'ALL'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Všechna sezení
          </button>
          <button
            type="button"
            onClick={() => setLocationType('ONLINE')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              locationType === 'ONLINE'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Online
          </button>
          <button
            type="button"
            onClick={() => setLocationType('OFFLINE')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              locationType === 'OFFLINE'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Osobní setkání
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrovat podle hry či města..."
            className="h-8 w-full rounded-lg border border-slate-700 bg-slate-800 pl-8 pr-3 text-xs text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-56 rounded-2xl border border-slate-800 bg-slate-900/40 p-6 animate-pulse space-y-3">
              <div className="h-5 w-28 bg-slate-800 rounded" />
              <div className="h-6 w-44 bg-slate-800 rounded" />
              <div className="h-10 w-full bg-slate-800 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && filteredSessions.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-12 text-center space-y-3">
          <SwordsIcon className="mx-auto h-12 w-12 text-slate-600 mb-2" />
          <h3 className="text-base font-bold text-white">Žádná otevřená herní sezení</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {search
              ? 'Žádné sezení neodpovídá zadanému filtru.'
              : 'Aktuálně není k dispozici žádné otevřené sezení. Můžete vytvořit první stůl.'}
          </p>
          <div className="pt-2">
            <Link
              to="/sessions/new"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              <PlusCircleIcon className="h-4 w-4" />
              <span>Založit stůl</span>
            </Link>
          </div>
        </div>
      )}

      {/* Sessions list */}
      {!loading && !error && filteredSessions.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filteredSessions.map((session) => {
            const joinedCount = session.participants?.length || 1
            const formattedTime = new Date(session.startTime).toLocaleString('cs-CZ', {
              dateStyle: 'short',
              timeStyle: 'short',
            })

            return (
              <div
                key={session.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-6 hover:border-amber-500/40 transition-all group"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                    <span className="font-semibold text-amber-400">{session.game?.title || 'Desková hra'}</span>
                    <span className="bg-slate-800 px-2 py-0.5 rounded text-slate-300">{formattedTime}</span>
                  </div>
                  <Link
                    to="/sessions/$sessionId"
                    params={{ sessionId: session.id }}
                    className="block text-lg font-bold text-white mb-2 leading-snug group-hover:text-amber-400 transition-colors"
                  >
                    {session.title}
                  </Link>
                  <div className="space-y-1 text-xs text-slate-400">
                    <p>📍 {session.locationType === 'ONLINE' ? 'Online' : (session.location || 'Osobní sraz')}</p>
                    <p>👤 Hostitel: <span className="text-slate-300 font-medium">{session.host?.username || 'Uživatel'}</span></p>
                    <p className="text-[11px] text-slate-500">Pozvánka: <code className="bg-slate-800 px-1 py-0.5 rounded text-amber-400">{session.inviteCode}</code></p>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-emerald-400">
                      {joinedCount} / {session.maxPlayers} hráčů
                    </span>
                    <span className="text-[10px] text-slate-500 ml-1.5">• {session.experienceLevel}</span>
                  </div>
                  <Link
                    to="/sessions/$sessionId"
                    params={{ sessionId: session.id }}
                    className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                  >
                    Vstoupit do stolu
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

