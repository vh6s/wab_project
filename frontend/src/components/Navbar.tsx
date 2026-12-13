import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { usePwa } from '../context/PwaContext'
import { UserProfileMenu } from './UserProfileMenu'
import { NotificationBell } from './NotificationBell'
import { NavbarMobileDrawer, type NavbarLinkItem } from './NavbarMobileDrawer'
import {
  DiceIcon,
  DownloadIcon,
  SwordsIcon,
  TrophyIcon,
  StoreIcon,
  ShoppingBagIcon,
  UsersIcon,
  MenuIcon,
  PuzzleIcon,
  XIcon,
  UserIcon,
} from './icons'

const NAV_LINKS: readonly NavbarLinkItem[] = [
  { name: 'Hry', href: '/games', icon: DiceIcon },
  { name: 'Herní stoly', href: '/sessions', icon: SwordsIcon },
  { name: 'Herní pluginy', href: '/plugins', icon: PuzzleIcon },
  { name: 'Herny', href: '/venues', icon: StoreIcon },
  { name: 'Turnaje', href: '/tournaments', icon: TrophyIcon },
  { name: 'Bazar', href: '/market', icon: ShoppingBagIcon },
  { name: 'Komunita', href: '/community', icon: UsersIcon },
]

export function Navbar() {
  const { user, isAuthenticated, login, register, logout, isLoading } = useAuth()
  const { canInstall, isStandalone, promptInstall } = usePwa()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    if (!mobileMenuOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [mobileMenuOpen])

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800 bg-slate-950/95 backdrop-blur safe-top">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 gap-3">
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-2.5 text-white hover:text-amber-400 transition-colors shrink-0"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-slate-950 font-bold">
            <DiceIcon className="h-5 w-5" />
          </div>
          <span className="text-lg font-extrabold tracking-tight">Deskoverz</span>
        </Link>

        <nav
          aria-label="Hlavní navigace"
          className="hidden min-w-0 flex-1 items-center justify-center gap-1 overflow-x-auto lg:flex"
        >
          {NAV_LINKS.map((item) => {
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

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center gap-2">
            {canInstall && !isStandalone && (
              <button
                type="button"
                onClick={() => void promptInstall()}
                title="Nainstalovat aplikaci"
                className="hidden xl:inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors"
              >
                <DownloadIcon className="h-3.5 w-3.5" />
                <span>Nainstalovat</span>
              </button>
            )}
            {isLoading ? (
              <div className="h-9 w-24 animate-pulse rounded-xl bg-slate-800" />
            ) : isAuthenticated && user ? (
              <UserProfileMenu user={user} onLogout={logout} />
            ) : (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
                <button
                  type="button"
                  onClick={() => void login()}
                  className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-900 hover:text-white transition-colors"
                >
                  Přihlášení
                </button>
                <button
                  type="button"
                  onClick={() => void register()}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  Registrace
                </button>
              </div>
            )}
          </div>

          {!isLoading && isAuthenticated && user && (
            <Link
              to="/profile"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Můj hráčský profil"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-amber-300 md:hidden"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.username}
                  className="h-7 w-7 rounded-full object-cover"
                />
              ) : (
                <UserIcon className="h-5 w-5" />
              )}
            </Link>
          )}
          {!isLoading && isAuthenticated && user && <NotificationBell />}
          <div className="flex lg:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Zavřít hlavní menu' : 'Otevřít hlavní menu'}
              className="rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
            >
              {mobileMenuOpen ? <XIcon className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <NavbarMobileDrawer
          navLinks={NAV_LINKS}
          isAuthenticated={isAuthenticated}
          user={user}
          canInstall={canInstall && !isStandalone}
          onInstall={() => void promptInstall()}
          onLogin={() => void login()}
          onRegister={() => void register()}
          onLogout={logout}
          onClose={() => setMobileMenuOpen(false)}
        />
      )}
    </header>
  )
}
