import { createFileRoute, Link } from '@tanstack/react-router'
import {
  DiceIcon,
  SwordsIcon,
  TrophyIcon,
  StoreIcon,
  ShoppingBagIcon,
  PuzzleIcon,
  UsersIcon,
  PlusCircleIcon,
} from '../components/icons'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  const features = [
    {
      title: 'Herní sezení & WebRTC',
      description: 'Založte stůl pro partu přátel nebo se připojte k otevřené hře. Podpora online streamování i offline srazů.',
      icon: SwordsIcon,
      color: 'from-amber-500/20 to-orange-500/20 text-amber-400 border-amber-500/30',
      badge: 'Živý matchmaking',
    },
    {
      title: 'Katalog her & Analytika',
      description: 'Detailní databáze her propojená se statistikami vítězství, průměrného herního času a strategií hráčů.',
      icon: DiceIcon,
      color: 'from-indigo-500/20 to-blue-500/20 text-indigo-400 border-indigo-500/30',
      badge: 'Chytrá data',
    },
    {
      title: 'Systém UI Pluginů',
      description: 'Unikátní herní rozhraní pro každou deskovku. Komunita může nahrávat a sdílet vlastní JSON layouty.',
      icon: PuzzleIcon,
      color: 'from-purple-500/20 to-pink-500/20 text-purple-400 border-purple-500/30',
      badge: 'Otevřené API',
    },
    {
      title: 'Herny & Rezervace stolů',
      description: 'Prezentace deskoherních podniků. Prohlédněte si jejich půjčovní katalog a rezervujte stůl na páteční večer.',
      icon: StoreIcon,
      color: 'from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/30',
      badge: 'Podniky a kluby',
    },
    {
      title: 'Turnajový systém',
      description: 'Automatické generování pavouků, rozdělení do skupin, správa bodování a oficiální žebříčky.',
      icon: TrophyIcon,
      color: 'from-yellow-500/20 to-amber-500/20 text-yellow-400 border-yellow-500/30',
      badge: 'E-Sport & Deskovky',
    },
    {
      title: 'Bazar s hlídáním titulů',
      description: 'Nákup a prodej her mezi hráči. Nastavte si sledování a systém vás upozorní, jakmile se objeví vaše vysněná hra.',
      icon: ShoppingBagIcon,
      color: 'from-rose-500/20 to-red-500/20 text-rose-400 border-rose-500/30',
      badge: 'Chytré notifikace',
    },
  ]

  const liveSessions = [
    {
      id: 'session-1',
      title: 'Duna: Impérium – Večerní souboj o Arrakis',
      game: 'Duna: Impérium',
      host: 'Vojta_Strateg',
      location: 'Offline • Brno (Black Oil herna)',
      players: '3 / 4 hráčů',
      exp: 'Zkušení',
      time: 'Dnes v 19:30',
    },
    {
      id: 'session-2',
      title: 'Kaskádie pro pohodový večer',
      game: 'Kaskádie (Cascaida)',
      host: 'Terka_Deskovky',
      location: 'Online • Hlasový & Video přenos',
      players: '2 / 4 hráčů',
      exp: 'Všichni vítáni',
      time: 'Dnes v 20:00',
    },
    {
      id: 'session-3',
      title: 'Archy Nova – Komplexní stavba ZOO',
      game: 'Archa Nova',
      host: 'Kuba_99',
      location: 'Offline • Praha (Geekárna)',
      players: '1 / 3 hráčů',
      exp: 'Kompetitivní',
      time: 'Zítra v 18:00',
    },
  ]

  return (
    <div className="space-y-20 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 md:pt-24">
        {/* Glow Effects */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 h-96 w-[600px] rounded-full bg-gradient-to-tr from-amber-500/20 via-indigo-500/20 to-purple-500/10 blur-3xl -z-10" />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs font-semibold text-amber-400 mb-6 backdrop-blur-sm">
            <span className="flex h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            Nová sociální síť pro české i mezinárodní deskovkáře
          </div>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white max-w-4xl mx-auto leading-tight sm:leading-tight">
            Najděte spoluhráče, organizujte partie a prozkoumejte{' '}
            <span className="bg-gradient-to-r from-amber-400 via-orange-400 to-amber-200 bg-clip-text text-transparent">
              svět deskových her
            </span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Spojujeme hráče, komunitní kluby a specializované herny. Veďte si herní deník,
            zapojte se do online video partií s vlastními pluginy nebo si zarezervujte stůl v oblíbeném podniku.
          </p>

          {/* Action CTAs */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/sessions"
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/25 hover:from-amber-400 hover:to-amber-500 transition-all hover:scale-105 active:scale-95"
            >
              <SwordsIcon className="h-5 w-5" />
              <span>Prozkoumat otevřená sezení</span>
            </Link>

            <Link
              to="/games"
              className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-6 py-3.5 text-sm font-semibold text-white hover:bg-slate-700 hover:border-slate-600 transition-all"
            >
              <DiceIcon className="h-5 w-5 text-amber-400" />
              <span>Katalog deskových her</span>
            </Link>
          </div>

          {/* Quick Stats Grid */}
          <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto border-t border-slate-800/80 pt-10">
            <div>
              <p className="text-3xl font-black text-amber-400">1 200+</p>
              <p className="text-xs text-slate-400 font-medium mt-1">Her v katalogu</p>
            </div>
            <div>
              <p className="text-3xl font-black text-indigo-400">350+</p>
              <p className="text-xs text-slate-400 font-medium mt-1">Aktivních hráčů</p>
            </div>
            <div>
              <p className="text-3xl font-black text-emerald-400">45+</p>
              <p className="text-xs text-slate-400 font-medium mt-1">Herních podniků & klubů</p>
            </div>
            <div>
              <p className="text-3xl font-black text-purple-400">99.9%</p>
              <p className="text-xs text-slate-400 font-medium mt-1">Dostupnost & WebRTC</p>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Modules Grid */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Všechny nástroje pro moderní hraní
          </h2>
          <p className="mt-3 text-sm text-slate-400">
            Platforma navržená od hráčů pro hráče i podniky. Kompletní sada funkcí v jednom responzivním rozhraní.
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
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-700/60">
                    {feature.badge}
                  </span>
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
              Právě otevřené herní stoly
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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {liveSessions.map((session) => (
            <div
              key={session.id}
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-5 hover:border-amber-500/40 transition-all"
            >
              <div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
                  <span className="font-semibold text-amber-400">{session.game}</span>
                  <span className="bg-slate-800 px-2 py-0.5 rounded text-slate-300">{session.time}</span>
                </div>
                <h3 className="text-base font-bold text-white mb-2 leading-snug">
                  {session.title}
                </h3>
                <div className="space-y-1 text-xs text-slate-400">
                  <p>📍 {session.location}</p>
                  <p>👤 Založil: <span className="text-slate-300 font-medium">{session.host}</span></p>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-emerald-400">{session.players}</span>
                  <span className="text-[10px] text-slate-500 ml-1.5">• {session.exp}</span>
                </div>
                <Link
                  to="/sessions"
                  className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-amber-500 hover:text-slate-950 transition-colors"
                >
                  Připojit se
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Community Call to Action */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 px-6 py-12 md:px-12 md:py-16 text-center shadow-2xl">
          <div className="max-w-2xl mx-auto space-y-4">
            <h2 className="text-3xl font-black text-white">
              Jste herna, hospůdka nebo herní klub?
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Vytvořte si firemní profil, uveřejněte nabídku svých her k zapůjčení a umožněte hráčům přímé rezervace stolů a místností.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <Link
                to="/venues"
                className="rounded-xl bg-indigo-600 px-5 py-3 text-xs font-bold text-white hover:bg-indigo-500 shadow-md shadow-indigo-600/20 transition-all"
              >
                Registrovat hernu či klub
              </Link>
              <Link
                to="/community"
                className="rounded-xl border border-slate-700 bg-slate-800/70 px-5 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-all"
              >
                Více informací
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
