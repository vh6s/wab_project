import { useState, useEffect } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  DiceIcon,
  SwordsIcon,
  PuzzleIcon,
  PlusCircleIcon,
} from '../components/icons'
import { api } from '../lib/api'
import type { GameSession } from '../types/api'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  const [liveSessions, setLiveSessions] = useState<GameSession[]>([])
  const [loadingSessions, setLoadingSessions] = useState(true)

  useEffect(() => {
    async function loadSessions() {
      try {
        const response = await api.get<{ sessions?: GameSession[] } | GameSession[]>('/sessions')
        const items = Array.isArray(response) ? response : (response?.sessions ?? [])
        setLiveSessions(
          items
            .filter((s) => s.status !== 'COMPLETED' && s.status !== 'CANCELLED')
            .slice(0, 6)
        )
      } catch {
        setLiveSessions([])
      } finally {
        setLoadingSessions(false)
      }
    }
    loadSessions()
  }, [])

  const mainSections = [
    {
      title: 'Herní stoly',
      description: 'Připojte se k otevřené hře nebo založte stůl pro přátele online i osobně.',
      href: '/sessions',
      icon: SwordsIcon,
      actionLabel: 'Najít herní stůl →',
    },
    {
      title: 'Katalog deskových her',
      description: 'Prohlížejte databázi her, spravujte vlastní sbírku a sledujte statistiky partií.',
      href: '/games',
      icon: DiceIcon,
      actionLabel: 'Procházet hry →',
    },
    {
      title: 'Herní pluginy',
      description: 'Digitální počítadla bodů, kostky a pomocníci na mobil či tablet přímo ke stolu.',
      href: '/plugins',
      icon: PuzzleIcon,
      actionLabel: 'Zobrazit pluginy →',
    },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-10 sm:px-6 lg:px-8 space-y-10 sm:space-y-14">
      {/* Clean Hero Section */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-10">
        <div className="max-w-3xl space-y-5">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Najděte spoluhráče a hrajte deskové hry jednoduše
          </h1>

          <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
            Založte si herní stůl, připojte se k ostatním hráčům, veďte si přehled odehraných partií a využijte chytré herní pluginy přímo u stolu.
          </p>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-2">
            <Link
              to="/sessions"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              <SwordsIcon className="h-5 w-5" />
              <span>Otevřené herní stoly</span>
            </Link>

            <Link
              to="/sessions/new"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700 transition-colors"
            >
              <PlusCircleIcon className="h-5 w-5 text-amber-400" />
              <span>Založit nový stůl</span>
            </Link>

            <Link
              to="/games"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <DiceIcon className="h-5 w-5 text-slate-400" />
              <span>Katalog her</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 3 Direct Main Sections */}
      <section aria-labelledby="main-sections-heading" className="space-y-4">
        <h2 id="main-sections-heading" className="text-xl font-bold text-white">
          Co zde najdete
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {mainSections.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                to={item.href}
                className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900 p-6 hover:border-amber-500/60 hover:bg-slate-900/80 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800 text-amber-400">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-bold text-white group-hover:text-amber-400 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <span className="mt-5 inline-block text-sm font-semibold text-amber-400">
                  {item.actionLabel}
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      {/* Open Gaming Tables */}
      <section aria-labelledby="open-tables-heading" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 id="open-tables-heading" className="text-xl font-bold text-white">
              Otevřené herní stoly
            </h2>
            <p className="text-sm text-slate-400">
              Připojte se k rozehraným nebo plánovaným partiím.
            </p>
          </div>

          <Link
            to="/sessions"
            className="text-sm font-semibold text-amber-400 hover:text-amber-300 transition-colors"
          >
            Zobrazit všechny stoly →
          </Link>
        </div>

        {loadingSessions ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-44 rounded-2xl border border-slate-800 bg-slate-900 p-5 animate-pulse"
              />
            ))}
          </div>
        ) : liveSessions.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center space-y-3">
            <p className="text-sm text-slate-300">
              Momentálně nejsou otevřené žádné herní stoly.
            </p>
            <Link
              to="/sessions/new"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              <PlusCircleIcon className="h-4 w-4" />
              <span>Založit první stůl</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {liveSessions.map((session) => (
              <Link
                key={session.id}
                to="/sessions/$sessionId"
                params={{ sessionId: session.id }}
                className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900 p-5 hover:border-amber-500/60 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                    <span className="font-semibold text-amber-400">
                      {session.game?.title || 'Desková hra'}
                    </span>
                    <span className="rounded-lg bg-slate-800 px-2.5 py-1">
                      {new Date(session.startTime).toLocaleDateString('cs-CZ')}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-white group-hover:text-amber-400 transition-colors">
                    {session.title}
                  </h3>

                  <div className="space-y-1 text-sm text-slate-300 pt-1">
                    <p>
                      Místo:{' '}
                      <span className="text-white">
                        {session.locationType === 'ONLINE' ? 'Online' : session.location || 'Osobní setkání'}
                      </span>
                    </p>
                    <p>
                      Hostitel:{' '}
                      <span className="text-white">{session.host?.username || 'Hráč'}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-800 flex items-center justify-between text-sm">
                  <span className="font-semibold text-emerald-400">
                    {session.participants?.length || 1} / {session.maxPlayers} hráčů
                  </span>
                  <span className="font-semibold text-amber-400 group-hover:underline">
                    Otevřít stůl →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
