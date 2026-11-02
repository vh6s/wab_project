import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import {
  DiceIcon,
  SwordsIcon,
  TrophyIcon,
  StoreIcon,
  ShoppingBagIcon,
  PuzzleIcon,
  UsersIcon,
  PlusCircleIcon,
  MenuIcon,
  XIcon,
  ShieldIcon,
} from './icons'

export function Navbar() {
  const { user, isAuthenticated, logout, isLoading } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const navLinks = [
    { name: 'Hry', href: '/games', icon: DiceIcon },
    { name: 'Herní stoly', href: '/sessions', icon: SwordsIcon },
    { name: 'Herní pluginy', href: '/plugins', icon: PuzzleIcon },
    { name: 'Herny', href: '/venues', icon: StoreIcon },
    { name: 'Turnaje', href: '/tournaments', icon: TrophyIcon },
    { name: 'Bazar', href: '/market', icon: ShoppingBagIcon },
    { name: 'Komunita', href: '/community', icon: UsersIcon },
  ]

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 gap-4">
        {/* Brand & Main Navigation */}
        <div className="flex items-center gap-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-white hover:text-amber-400 transition-colors shrink-0"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-slate-950 font-bold">
              <DiceIcon className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight">Deskoverz</span>
          </Link>

          <nav aria-label="Hlavní navigace" className="hidden lg:flex items-center gap-1">
            {navLinks.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-900 hover:text-white transition-colors whitespace-nowrap"
                  activeProps={{
                    className: 'bg-slate-800 text-amber-400 font-semibold',
                  }}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.name}</span>
                </Link>
              )
            })}
          </nav>
        </div>

        {/* Desktop Actions & User */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          <Link
            to="/sessions/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
          >
            <PlusCircleIcon className="h-4 w-4 shrink-0" />
            <span>Nový stůl</span>
          </Link>

          <Link
            to="/plugins/new"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap"
          >
            <PuzzleIcon className="h-4 w-4 text-amber-400 shrink-0" />
            <span>Vytvořit herní plugin</span>
          </Link>

          {isLoading ? (
            <div className="h-9 w-24 animate-pulse rounded-xl bg-slate-800" />
          ) : isAuthenticated && user ? (
            <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
              {user.role === 'ADMIN' && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors"
                >
                  <ShieldIcon className="h-4 w-4" />
                  <span>Správa</span>
                </Link>
              )}
              <span className="text-sm font-semibold text-slate-200 px-2">
                {user.username}
              </span>
              <button
                type="button"
                onClick={logout}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-300 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 transition-colors"
              >
                Odhlásit
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
              <Link
                to="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-900 hover:text-white transition-colors"
              >
                Přihlášení
              </Link>
              <Link
                to="/register"
                className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
              >
                Registrace
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Menu Button */}
        <div className="flex lg:hidden items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Zavřít hlavní menu' : 'Otevřít hlavní menu'}
            className="rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
          >
            {mobileMenuOpen ? <XIcon className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Panel */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobilní navigace"
          className="lg:hidden border-b border-slate-800 bg-slate-950 px-4 pb-6 pt-3 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {navLinks.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium text-slate-200 hover:bg-slate-900 transition-colors"
                  activeProps={{
                    className: 'bg-slate-800 text-amber-400 font-semibold',
                  }}
                >
                  <Icon className="h-5 w-5 text-slate-400 shrink-0" />
                  <span>{item.name}</span>
                </Link>
              )
            })}
          </div>

          <div className="border-t border-slate-800 pt-4 flex flex-col gap-2.5">
            <Link
              to="/sessions/new"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              <PlusCircleIcon className="h-4 w-4" />
              <span>Založit herní stůl</span>
            </Link>

            <Link
              to="/plugins/new"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800"
            >
              <PuzzleIcon className="h-4 w-4 text-amber-400" />
              <span>Vytvořit herní plugin</span>
            </Link>

            {isAuthenticated && user ? (
              <div className="border-t border-slate-800 pt-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">{user.username}</span>
                  {user.role === 'ADMIN' && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="rounded-lg bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-xs font-semibold text-amber-300"
                    >
                      Správa
                    </Link>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    logout()
                  }}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-rose-300 hover:bg-rose-500/10"
                >
                  Odhlásit se
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-semibold text-slate-200"
                >
                  Přihlásit se
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center rounded-xl bg-slate-800 py-2.5 text-sm font-semibold text-white"
                >
                  Registrace
                </Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  )
}
