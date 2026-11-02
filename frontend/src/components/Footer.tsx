import { Link } from '@tanstack/react-router'
import { DiceIcon } from './icons'

export function Footer() {
  return (
    <footer className="border-t border-slate-800 bg-slate-950 text-slate-400">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-slate-950">
            <DiceIcon className="h-4 w-4" />
          </div>
          <div>
            <span className="text-base font-bold text-white">Deskoverz</span>
            <p className="text-xs text-slate-400">
              Platforma pro hráče deskových her, herní stoly a herní pluginy.
            </p>
          </div>
        </div>

        <nav aria-label="Patička webu" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <Link to="/games" className="hover:text-amber-400 transition-colors">
            Hry
          </Link>
          <Link to="/sessions" className="hover:text-amber-400 transition-colors">
            Herní stoly
          </Link>
          <Link to="/plugins" className="hover:text-amber-400 transition-colors">
            Herní pluginy
          </Link>
          <Link to="/venues" className="hover:text-amber-400 transition-colors">
            Herny
          </Link>
          <Link to="/tournaments" className="hover:text-amber-400 transition-colors">
            Turnaje
          </Link>
          <Link to="/market" className="hover:text-amber-400 transition-colors">
            Bazar
          </Link>
        </nav>
      </div>
    </footer>
  )
}
