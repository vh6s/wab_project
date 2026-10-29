import { Link } from '@tanstack/react-router'
import { DiceIcon } from './icons'

export function Footer() {
  return (
    <footer className="border-t border-slate-800 bg-slate-950 text-slate-400">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          {/* Brand info */}
          <div className="space-y-4 md:col-span-1">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-amber-500 to-indigo-600 text-white">
                <DiceIcon className="h-5 w-5" />
              </div>
              <span className="text-lg font-bold text-white">Deskoverz</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Komunitní ekosystém pro milovníky deskových her, herny, kluby i tvůrce pluginů. Najděte partu, hrajte a soutěžte.
            </p>
            <p className="text-[11px] text-slate-500">
              © {new Date().getFullYear()} Deskoverz. Všechna práva vyhrazena.
            </p>
          </div>

          {/* Column: Hraní & Sezení */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Hraní & Spoluhráči
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link to="/sessions" className="hover:text-amber-400 transition-colors">
                  Otevřená sezení
                </Link>
              </li>
              <li>
                <Link to="/games" className="hover:text-amber-400 transition-colors">
                  Katalog deskových her
                </Link>
              </li>
              <li>
                <Link to="/tournaments" className="hover:text-amber-400 transition-colors">
                  Turnaje & Žebříčky
                </Link>
              </li>
              <li>
                <span className="text-slate-500">Online herní stoly s videem</span>
              </li>
            </ul>
          </div>

          {/* Column: Podniky & Komunita */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Herny & Bazar
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link to="/venues" className="hover:text-amber-400 transition-colors">
                  Seznam heren & podniků
                </Link>
              </li>
              <li>
                <span className="text-slate-500">Rezervace stolů & místností</span>
              </li>
              <li>
                <Link to="/market" className="hover:text-amber-400 transition-colors">
                  Bazar deskových her
                </Link>
              </li>
              <li>
                <Link to="/community" className="hover:text-amber-400 transition-colors">
                  Herní kluby & skupiny
                </Link>
              </li>
            </ul>
          </div>

          {/* Column: Komunita & Rozšíření */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Komunita & Rozšíření
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link to="/plugins" className="hover:text-amber-400 transition-colors">
                  Katalog herních pluginů
                </Link>
              </li>
              <li>
                <Link to="/plugins/new" className="hover:text-amber-400 transition-colors">
                  Vytvořit vlastní plugin
                </Link>
              </li>
              <li>
                <span className="text-slate-400">Pravidla a doporučení</span>
              </li>
              <li>
                <span className="inline-flex items-center gap-1.5 rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400 border border-emerald-500/20">
                  Připraveno pro mobily
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  )
}

