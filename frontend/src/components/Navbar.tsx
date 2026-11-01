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
  SearchIcon,
  PlusCircleIcon,
  MenuIcon,
  XIcon,
  UserIcon,
  ChevronDownIcon,
  BookOpenIcon,
  ShieldIcon,
} from './icons'

export function Navbar() {
  const { user, isAuthenticated, logout, isLoading } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [userDropdownOpen, setUserDropdownOpen] = useState(false)
  const [moreDropdownOpen, setMoreDropdownOpen] = useState(false)

  // Primary navigation links (always visible on desktop)
  const primaryNavLinks: Array<{
    name: string
    href: string
    icon: (props: React.SVGProps<SVGSVGElement>) => React.ReactElement
    badge?: string
  }> = [
    { name: 'Katalog', href: '/games', icon: DiceIcon },
    { name: 'Sezení', href: '/sessions', icon: SwordsIcon },
    { name: 'Herny', href: '/venues', icon: StoreIcon },
  ]

  // Secondary navigation links (inlined on xl+ screens, grouped in "Více ▾" on lg screens)
  const secondaryNavLinks: Array<{
    name: string
    href: string
    icon: (props: React.SVGProps<SVGSVGElement>) => React.ReactElement
    badge?: string
  }> = [
    { name: 'Pluginy', href: '/plugins', icon: PuzzleIcon },
    { name: 'Turnaje', href: '/tournaments', icon: TrophyIcon },
    { name: 'Bazar', href: '/market', icon: ShoppingBagIcon },
    { name: 'Komunita', href: '/community', icon: UsersIcon },
  ]

  // All navigation links combined for mobile menu
  const allNavLinks = [...primaryNavLinks, ...secondaryNavLinks]

  const userAvatar = user?.avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${user?.username || 'player'}`

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-800/80 bg-slate-900/90 backdrop-blur-md transition-colors">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8 gap-4">
        {/* Brand / Logo */}
        <div className="flex items-center gap-4 xl:gap-8 shrink-0">
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="flex h-9 w-9 xl:h-10 xl:w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-500 to-indigo-600 shadow-lg shadow-indigo-500/20 group-hover:scale-105 transition-transform duration-200 shrink-0">
              <DiceIcon className="h-5 w-5 xl:h-6 xl:w-6 text-white" />
            </div>
            <div className="flex flex-col">
              <span className="text-lg xl:text-xl font-black tracking-tight text-white group-hover:text-amber-400 transition-colors whitespace-nowrap">
                Deskoverz
              </span>
              <span className="text-[9px] xl:text-[10px] font-medium uppercase tracking-wider text-slate-400 -mt-1 hidden sm:inline whitespace-nowrap">
                Komunita deskových her
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1 shrink-0">
            {/* Primary Links */}
            {primaryNavLinks.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs xl:text-sm font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition-all whitespace-nowrap group shrink-0"
                  activeProps={{ className: 'bg-slate-800 text-amber-400 font-semibold' }}
                >
                  <Icon className="h-4 w-4 text-slate-400 group-hover:text-amber-400 transition-colors shrink-0" />
                  <span>{item.name}</span>
                  {item.badge && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-400 border border-emerald-500/30 shrink-0">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      {item.badge}
                    </span>
                  )}
                </Link>
              )
            })}

            {/* Secondary Links: Directly visible on screens >= 1280px (xl) */}
            <div className="hidden xl:flex items-center gap-1 shrink-0">
              {secondaryNavLinks.map((item) => {
                const Icon = item.icon
                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs xl:text-sm font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition-all whitespace-nowrap group shrink-0"
                    activeProps={{ className: 'bg-slate-800 text-amber-400 font-semibold' }}
                  >
                    <Icon className="h-4 w-4 text-slate-400 group-hover:text-amber-400 transition-colors shrink-0" />
                    <span>{item.name}</span>
                  </Link>
                )
              })}
            </div>

            {/* Dropdown "Více ▾": Elegantly collapses secondary links on medium laptop screens (1024px - 1280px) */}
            <div className="relative xl:hidden">
              <button
                type="button"
                onClick={() => setMoreDropdownOpen(!moreDropdownOpen)}
                className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition-all whitespace-nowrap shrink-0"
              >
                <span>Více</span>
                <ChevronDownIcon className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {moreDropdownOpen && (
                <div
                  className="absolute left-0 mt-2 w-48 rounded-xl border border-slate-700/80 bg-slate-900 py-1.5 shadow-2xl ring-1 ring-black/40 z-50 animate-in fade-in"
                  onMouseLeave={() => setMoreDropdownOpen(false)}
                >
                  {secondaryNavLinks.map((item) => {
                    const Icon = item.icon
                    return (
                      <Link
                        key={item.name}
                        to={item.href}
                        onClick={() => setMoreDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                        activeProps={{ className: 'bg-slate-800 text-amber-400 font-semibold' }}
                      >
                        <Icon className="h-4 w-4 text-slate-400" />
                        <span>{item.name}</span>
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          </nav>
        </div>

        {/* Right Action Tools */}
        <div className="hidden md:flex items-center gap-2.5 xl:gap-3 shrink-0">
          {/* Dynamic Search Bar (compact by default, smoothly expands on focus) */}
          <div className="relative group shrink-0">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 group-focus-within:text-amber-400 transition-colors" />
            <input
              type="text"
              placeholder="Hledat..."
              className="h-8.5 w-28 xl:w-44 rounded-lg border border-slate-700/80 bg-slate-800/60 pl-8 pr-3 text-xs text-slate-200 placeholder-slate-400 transition-all duration-200 focus:w-56 focus:border-amber-500 focus:bg-slate-800 focus:outline-none"
            />
          </div>

          {/* Create Session CTA Button */}
          <Link
            to="/sessions/new"
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 px-3 py-1.5 xl:px-3.5 xl:py-2 text-xs font-bold text-slate-950 shadow-md shadow-amber-500/20 hover:from-amber-400 hover:to-amber-500 transition-all active:scale-95 whitespace-nowrap shrink-0"
          >
            <PlusCircleIcon className="h-3.5 w-3.5 xl:h-4 xl:w-4 shrink-0" />
            <span>Vytvořit stůl</span>
          </Link>

          {/* Authenticated vs Guest controls */}
          {isLoading ? (
            <div className="h-8.5 w-20 animate-pulse rounded-lg bg-slate-800 shrink-0" />
          ) : isAuthenticated && user ? (
            <>
              {/* User Dropdown */}
              <div className="relative shrink-0">
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  type="button"
                  className="flex items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-800/60 p-1.5 pr-2.5 hover:bg-slate-800 transition-colors focus:outline-none shrink-0"
                >
                  <img
                    src={userAvatar}
                    alt={user.username}
                    className="h-6 w-6 xl:h-7 xl:w-7 rounded-md object-cover ring-1 ring-slate-600 bg-slate-700 shrink-0"
                  />
                  <div className="flex flex-col text-left">
                    <span className="text-xs font-semibold text-slate-200 leading-tight whitespace-nowrap">
                      {user.username}
                    </span>
                    <span className="text-[9px] text-amber-400 leading-none whitespace-nowrap">
                      {user.role}
                    </span>
                  </div>
                  <ChevronDownIcon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                </button>

                {userDropdownOpen && (
                  <div
                    className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-700/80 bg-slate-900 py-2 shadow-2xl ring-1 ring-black/40 z-50 animate-in fade-in"
                    onMouseLeave={() => setUserDropdownOpen(false)}
                  >
                    <div className="border-b border-slate-800 px-4 py-2">
                      <p className="text-xs font-medium text-slate-400">Přihlášen jako</p>
                      <p className="truncate text-sm font-semibold text-white">{user.email}</p>
                    </div>
                    <div className="py-1">
                      <a
                        href="#profile"
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                      >
                        <UserIcon className="h-4 w-4 text-slate-400" />
                        <span>Můj profil</span>
                      </a>
                      <a
                        href="#collection"
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                      >
                        <BookOpenIcon className="h-4 w-4 text-slate-400" />
                        <span>Herní deník & Sbírka</span>
                      </a>
                      <Link
                        to="/plugins/new"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                      >
                        <PuzzleIcon className="h-4 w-4 text-purple-400" />
                        <span>Vytvořit herní plugin</span>
                      </Link>
                      {user.role === 'ADMIN' && (
                        <Link
                          to="/admin"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-amber-400 hover:bg-amber-500/10 hover:text-amber-300 transition-colors"
                        >
                          <ShieldIcon className="h-4 w-4 text-amber-400" />
                          <span>Administrace</span>
                        </Link>
                      )}
                    </div>
                    <div className="border-t border-slate-800 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setUserDropdownOpen(false)
                          logout()
                        }}
                        className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-xs text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors"
                      >
                        Odhlásit se
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
              <Link
                to="/login"
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors whitespace-nowrap"
              >
                Přihlásit se
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500 transition-colors whitespace-nowrap shadow-sm shadow-indigo-600/30"
              >
                Registrace
              </Link>
            </div>
          )}
        </div>

        {/* Mobile & Tablet menu toggle (visible on all screens below lg) */}
        <div className="flex lg:hidden items-center gap-2">
          <button
            type="button"
            className="rounded-xl border border-slate-700/80 bg-slate-800/80 p-2 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Zavřít menu' : 'Otevřít menu'}
          >
            {mobileMenuOpen ? <XIcon className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Menu Panel */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-b border-slate-800 bg-slate-900/98 px-4 pb-6 pt-3 space-y-4 shadow-2xl backdrop-blur-xl animate-in slide-in-from-top-2">
          {/* Mobile search bar if on small screens */}
          <div className="md:hidden">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Hledat hru či sezení..."
                className="h-10 w-full rounded-xl border border-slate-700 bg-slate-800/80 pl-9 pr-4 text-xs text-slate-200 placeholder-slate-400 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {allNavLinks.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-800/40 p-3 text-xs font-medium text-slate-300 hover:border-slate-700 hover:bg-slate-800 hover:text-white transition-all"
                  activeProps={{ className: 'border-amber-500/50 bg-slate-800 text-amber-400 font-semibold' }}
                >
                  <Icon className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="truncate">{item.name}</span>
                  {item.badge && (
                    <span className="ml-auto rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-400">
                      {item.badge}
                    </span>
                  )}
                </Link>
              )
            })}
          </div>

          {/* Mobile Quick Actions */}
          <div className="pt-2 border-t border-slate-800 flex flex-col gap-2">
            <Link
              to="/sessions/new"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-2.5 text-xs font-bold text-slate-950 shadow-md shadow-amber-500/20"
            >
              <PlusCircleIcon className="h-4 w-4" />
              <span>Vytvořit herní stůl</span>
            </Link>

            <Link
              to="/plugins/new"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 hover:text-white"
            >
              <PuzzleIcon className="h-4 w-4 text-purple-400" />
              <span>Vytvořit herní plugin</span>
            </Link>

            {isAuthenticated && user && (
              <div className="border-t border-slate-800 pt-3 space-y-2">
                {user.role === 'ADMIN' && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-400 hover:bg-amber-500/20 transition-colors"
                  >
                    <ShieldIcon className="h-4 w-4 text-amber-400" />
                    <span>Administrace portálu</span>
                  </Link>
                )}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={userAvatar}
                      alt={user.username}
                      className="h-8 w-8 rounded-full ring-1 ring-slate-600 bg-slate-700"
                    />
                    <div>
                      <p className="text-xs font-semibold text-white">{user.username}</p>
                      <p className="text-[10px] text-amber-400">{user.role}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false)
                      logout()
                    }}
                    className="rounded-lg bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/20 border border-red-500/20 transition-colors"
                  >
                    Odhlásit se
                  </button>
                </div>
              </div>
            )}

            {!isAuthenticated && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center rounded-xl border border-slate-700 bg-slate-800/60 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  Přihlásit se
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center rounded-xl bg-indigo-600 py-2 text-xs font-bold text-white hover:bg-indigo-500"
                >
                  Registrace
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
