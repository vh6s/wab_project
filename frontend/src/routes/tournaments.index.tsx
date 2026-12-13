import { useCallback, useEffect, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { TournamentCard } from '../components/tournaments/TournamentCard'
import { PlusCircleIcon, SearchIcon, TrophyIcon } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { ApiError, api } from '../lib/api'
import {
  TOURNAMENT_FORMAT_META,
  TOURNAMENT_STATUS_META,
} from '../lib/tournament-labels'
import type {
  MyTournamentsResponse,
  Tournament,
  TournamentFormat,
  TournamentsListResponse,
  TournamentStatus,
} from '../types/tournament'

export const Route = createFileRoute('/tournaments/')({
  component: TournamentsIndexPage,
})

const PAGE_LIMIT = 12

function TournamentsIndexPage() {
  const { isAuthenticated, login } = useAuth()
  const [activeTab, setActiveTab] = useState<'all' | 'my' | 'my-groups'>('all')
  const [search, setSearch] = useState('')
  const [formatFilter, setFormatFilter] = useState<TournamentFormat | ''>('')
  const [statusFilter, setStatusFilter] = useState<TournamentStatus | ''>('')
  const [offset, setOffset] = useState(0)

  const [tournaments, setTournaments] = useState<Tournament[]>([])
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const loadTournaments = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage(null)

    try {
      if (activeTab === 'my') {
        if (!isAuthenticated) {
          setTournaments([])
          setTotal(0)
          return
        }
        const data = await api.get<MyTournamentsResponse>('/tournaments/my')
        setTournaments(data.items)
        setTotal(data.items.length)
      } else if (activeTab === 'my-groups') {
        if (!isAuthenticated) {
          setTournaments([])
          setTotal(0)
          return
        }
        const data = await api.get<TournamentsListResponse>('/tournaments', {
          scope: 'my-groups',
          search: search.trim() || undefined,
          format: formatFilter || undefined,
          status: statusFilter || undefined,
          limit: PAGE_LIMIT,
          offset,
        })
        setTournaments(data.items)
        setTotal(data.pagination.total)
      } else {
        const data = await api.get<TournamentsListResponse>('/tournaments', {
          search: search.trim() || undefined,
          format: formatFilter || undefined,
          status: statusFilter || undefined,
          limit: PAGE_LIMIT,
          offset,
        })
        setTournaments(data.items)
        setTotal(data.pagination.total)
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message)
      } else {
        setErrorMessage('Nepodařilo se načíst turnaje. Zkuste to prosím znovu.')
      }
    } finally {
      setIsLoading(false)
    }
  }, [activeTab, formatFilter, isAuthenticated, offset, search, statusFilter])

  useEffect(() => {
    void loadTournaments()
  }, [loadTournaments])

  const handleTabChange = (tab: 'all' | 'my' | 'my-groups') => {
    setActiveTab(tab)
    setOffset(0)
  }

  const handleResetFilters = () => {
    setSearch('')
    setFormatFilter('')
    setStatusFilter('')
    setOffset(0)
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            <TrophyIcon className="h-3.5 w-3.5" />
            <span>Komunitní a klubové soutěže</span>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white">
            Turnaje a ligy
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Vyřazovací pavouci, dlouhodobé ligy i skupinové šampionáty s živými výsledky.
          </p>
        </div>

        <Link
          to="/tournaments/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
        >
          <PlusCircleIcon className="h-4 w-4" />
          <span>Založit turnaj</span>
        </Link>
      </header>

      <nav
        aria-label="Přepínač přehledu turnajů"
        className="mb-6 flex items-center gap-2 border-b border-slate-800 pb-3"
      >
        <button
          type="button"
          onClick={() => handleTabChange('all')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            activeTab === 'all'
              ? 'bg-amber-500/15 text-amber-300'
              : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
          }`}
        >
          Všechny turnaje
        </button>
        <button
          type="button"
          onClick={() => handleTabChange('my')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            activeTab === 'my'
              ? 'bg-amber-500/15 text-amber-300'
              : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
          }`}
        >
          Moje turnaje
        </button>
        {isAuthenticated && (
          <button
            type="button"
            onClick={() => handleTabChange('my-groups')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === 'my-groups'
                ? 'bg-amber-500/15 text-amber-300'
                : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
            }`}
          >
            Moje skupiny
          </button>
        )}
      </nav>

      {(activeTab === 'all' || activeTab === 'my-groups') && (
        <section
          aria-label="Filtrování turnajů"
          className="mb-6 grid grid-cols-1 gap-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="relative lg:col-span-2">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setOffset(0)
              }}
              aria-label="Hledat turnaj nebo hru"
              placeholder="Hledat podle názvu turnaje, hry nebo místa..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <select
            value={formatFilter}
            onChange={(e) => {
              setFormatFilter(e.target.value as TournamentFormat | '')
              setOffset(0)
            }}
            aria-label="Filtrovat podle formátu"
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
          >
            <option value="">Všechny formáty</option>
            {(Object.keys(TOURNAMENT_FORMAT_META) as TournamentFormat[]).map((key) => (
              <option key={key} value={key}>
                {TOURNAMENT_FORMAT_META[key].label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as TournamentStatus | '')
              setOffset(0)
            }}
            aria-label="Filtrovat podle stavu"
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
          >
            <option value="">Všechny stavy</option>
            {(Object.keys(TOURNAMENT_STATUS_META) as TournamentStatus[]).map((key) => (
              <option key={key} value={key}>
                {TOURNAMENT_STATUS_META[key].label}
              </option>
            ))}
          </select>
        </section>
      )}

      {activeTab === 'my' && !isAuthenticated ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
          <TrophyIcon className="mx-auto h-10 w-10 text-amber-400" />
          <h2 className="mt-3 text-lg font-bold text-white">Přehled vašich turnajů</h2>
          <p className="mt-1 text-sm text-slate-400">
            Přihlaste se, abyste viděli turnaje, kterých se účastníte nebo které pořádáte.
          </p>
          <button
            type="button"
            onClick={() => void login()}
            className="mt-4 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
          >
            Přihlásit se
          </button>
        </div>
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((slot) => (
            <div
              key={slot}
              className="h-56 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/50 p-5"
            />
          ))}
        </div>
      ) : errorMessage ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center">
          <p className="text-sm text-red-200">{errorMessage}</p>
          <button
            type="button"
            onClick={() => void loadTournaments()}
            className="mt-3 rounded-lg bg-slate-800 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700"
          >
            Zkusit znovu
          </button>
        </div>
      ) : tournaments.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center">
          <TrophyIcon className="mx-auto h-10 w-10 text-slate-600" />
          <h2 className="mt-3 text-lg font-semibold text-white">Žádné turnaje nenalezeny</h2>
          <p className="mt-1 text-sm text-slate-400">
            {activeTab === 'my'
              ? 'Zatím nejste registrováni v žádném turnaji ani žádný nepořádáte.'
              : 'Zkuste upravit vyhledávání nebo založte nový turnaj pro svou oblíbenou hru.'}
          </p>
          {(search || formatFilter || statusFilter) && activeTab === 'all' && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Vymazat filtry
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {tournaments.map((tournament) => (
              <TournamentCard key={tournament.id} tournament={tournament} />
            ))}
          </div>

          {activeTab === 'all' && total > PAGE_LIMIT && (
            <div className="mt-8 flex items-center justify-between border-t border-slate-800 pt-4 text-sm text-slate-400">
              <span>
                Zobrazeno {offset + 1}–{Math.min(offset + PAGE_LIMIT, total)} z {total}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={offset === 0}
                  onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_LIMIT))}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Předchozí
                </button>
                <button
                  type="button"
                  disabled={offset + PAGE_LIMIT >= total}
                  onClick={() => setOffset((prev) => prev + PAGE_LIMIT)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Další
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  )
}
