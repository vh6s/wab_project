import { useState, useEffect } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  DiceIcon,
  SwordsIcon,
  TrophyIcon,
  StoreIcon,
  ShoppingBagIcon,
  PuzzleIcon,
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
        setLiveSessions(items.filter((s) => s.status !== 'COMPLETED' && s.status !== 'CANCELLED').slice(0, 3))
      } catch {
        setLiveSessions([])
      } finally {
        setLoadingSessions(false)
      }
    }
    loadSessions()
  }, [])

  const features = [
    {
      title: 'Herní sezení',
      description: 'Založte stůl pro partu přátel nebo se připojte k otevřené hře online i osobně.',
      icon: SwordsIcon,
      color: 'from-amber-500/20 to-orange-500/20 text-amber-400 border-amber-500/30',
    },
    {
      title: 'Katalog her',
      description: 'Detailní databáze deskových her se statistikami partií a hodnocením hráčů.',
      icon: DiceIcon,
      color: 'from-indigo-500/20 to-blue-500/20 text-indigo-400 border-indigo-500/30',
    },
    {
      title: 'Herní pluginy',
      description: 'Komunitní herní rozhraní a přizpůsobené layouty pro specifické deskovky.',
      icon: PuzzleIcon,
      color: 'from-purple-500/20 to-pink-500/20 text-purple-400 border-purple-500/30',
    },
    {
      title: 'Herny a kluby',
      description: 'Prezentace deskoherních podniků s nabídkou her k zapůjčení a rezervací stolů.',
      icon: StoreIcon,
      color: 'from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/30',
      badge: 'Připravujeme',
    },
    {
      title: 'Turnaje a soutěže',
      description: 'Turnajové pavouky, rozpisy zápasů, bodování a komunitní žebříčky.',
      icon: TrophyIcon,
      color: 'from-yellow-500/20 to-amber-500/20 text-yellow-400 border-yellow-500/30',
      badge: 'Připravujeme',
    },
    {
      title: 'Bazar deskových her',
      description: 'Nákup a prodej použitých her s možností hlídání hledaných titulů.',
      icon: ShoppingBagIcon,
      color: 'from-rose-500/20 to-red-500/20 text-rose-400 border-rose-500/30',
      badge: 'Připravujeme',
    },
  ]

  return (
    <div className="space-y-20 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 md:pt-24">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 h-96 w-[600px] rounded-full bg-gradient-to-tr from-amber-500/20 via-indigo-500/20 to-purple-500/10 blur-3xl -z-10" />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs font-semibold text-amber-400 mb-6 backdrop-blur-sm">
            <span className="flex h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            Komunitní platforma pro deskové hry
          </div>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white max-w-4xl mx-auto leading-tight sm:leading-tight">
            Najděte spoluhráče, organizujte partie a prozkoumejte{' '}
            <span className="bg-gradient-to-r from-amber-400 via-orange-400 to-amber-200 bg-clip-text text-transparent inline-block whitespace-nowrap">
              svět deskových her
            </span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Spojujeme hráče, komunitní kluby a herny. Veďte si herní deník,
            zapojte se do online partií nebo si najděte spoluhráče ve vašem městě.
          </p>

          {/* Action CTAs */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/sessions"
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/25 hover:from-amber-400 hover:to-amber-500 transition-all hover:scale-105 active:scale-95"
            >
              <SwordsIcon className="h-5 w-5" />
              <span>Prozkoumat sezení</span>
            </Link>

            <Link
              to="/games"
              className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-6 py-3.5 text-sm font-semibold text-white hover:bg-slate-700 hover:border-slate-600 transition-all"
            >
              <DiceIcon className="h-5 w-5 text-amber-400" />
              <span>Katalog her</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Feature Modules Grid */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Funkce platformy
          </h2>
          <p className="mt-3 text-sm text-slate-400">
            Nástroje pro organizaci herních večerů, katalog i komunitu.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature) => {
            const Icon = feature.icon
            return (
              <div
                key={feature.title}
                className="group relative rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 backdrop-blur-sm hover:border-slate-700 hover:bg-slate-800/50 transition-all duration-200"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-xl border bg-gradient-to-tr ${feature.color}`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  {feature.badge && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full border bg-slate-800 text-slate-400 border-slate-700">
                      {feature.badge}
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-white group-hover:text-amber-400 transition-colors">
                  {feature.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {feature.description}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Live Sessions Preview */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
              <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
              Aktuální příležitosti k hraní
            </div>
            <h2 className="text-2xl font-bold text-white mt-1">
              Otevřené herní stoly
            </h2>
          </div>
          <Link
            to="/sessions"
            className="flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors self-start sm:self-auto"
          >
            <span>Zobrazit všechna sezení</span>
            <span>→</span>
          </Link>
        </div>

        {loadingSessions ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-44 rounded-xl border border-slate-800 bg-slate-900/60 p-5 animate-pulse" />
            ))}
          </div>
        ) : liveSessions.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8 text-center space-y-2">
            <p className="text-sm text-slate-400">
              Aktuálně není k dispozici žádné otevřené sezení.
            </p>
            <div>
              <Link
                to="/sessions"
                className="mt-2 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                Založit první stůl
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {liveSessions.map((session) => (
              <div
                key={session.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-5 hover:border-amber-500/40 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
                    <span className="font-semibold text-amber-400">{session.game?.title || 'Hra'}</span>
                    <span className="bg-slate-800 px-2 py-0.5 rounded text-slate-300">
                      {new Date(session.startTime).toLocaleDateString('cs-CZ')}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white mb-2 leading-snug">
                    {session.title}
                  </h3>
                  <div className="space-y-1 text-xs text-slate-400">
                    <p>📍 {session.location || 'Online'}</p>
                    <p>👤 Hostitel: <span className="text-slate-300 font-medium">{session.host?.username || 'Uživatel'}</span></p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-400">
                    {session.participants?.length || 1} / {session.maxPlayers} hráčů
                  </span>
                  <Link
                    to="/sessions"
                    className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-amber-500 hover:text-slate-950 transition-colors"
                  >
                    Vstoupit
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
