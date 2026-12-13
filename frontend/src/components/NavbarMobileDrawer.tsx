import type { ComponentType, SVGProps } from 'react'
import { Link } from '@tanstack/react-router'
import type { User } from '../types/api'
import { DiceIcon, DownloadIcon, ShieldIcon, StoreIcon, UserIcon } from './icons'

export interface NavbarLinkItem {
  name: string
  href: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
}

interface NavbarMobileDrawerProps {
  navLinks: readonly NavbarLinkItem[]
  isAuthenticated: boolean
  user: User | null
  canInstall: boolean
  onInstall: () => void
  onLogin: () => void
  onRegister: () => void
  onLogout: () => void
  onClose: () => void
}

export function NavbarMobileDrawer({
  navLinks,
  isAuthenticated,
  user,
  canInstall,
  onInstall,
  onLogin,
  onRegister,
  onLogout,
  onClose,
}: NavbarMobileDrawerProps) {
  return (
    <nav
      aria-label="Mobilní navigace"
      className="lg:hidden max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-slate-800 bg-slate-950 px-4 pb-6 pt-3 space-y-4"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {navLinks.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              to={item.href}
              onClick={onClose}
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

      {canInstall && (
        <button
          type="button"
          onClick={() => {
            onClose()
            onInstall()
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 py-2.5 text-sm font-semibold text-amber-300 transition-colors hover:bg-amber-500/20"
        >
          <DownloadIcon className="h-4 w-4" />
          <span>Nainstalovat aplikaci</span>
        </button>
      )}

      <div className="border-t border-slate-800 pt-4 flex flex-col gap-2">
        {isAuthenticated && user ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3 px-2 py-1">
              <div className="flex min-w-0 items-center gap-2.5">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.username}
                    className="h-7 w-7 shrink-0 rounded-full border border-slate-700 object-cover"
                  />
                ) : (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-amber-400">
                    <UserIcon className="h-4 w-4" />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{user.username}</p>
                  <p className="truncate text-xs text-slate-400">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onLogout()
                }}
                className="shrink-0 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-rose-300 hover:bg-rose-500/10"
              >
                Odhlásit se
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <Link
                to="/profile"
                onClick={onClose}
                className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-900"
              >
                <UserIcon className="h-4 w-4 text-slate-400" />
                <span>Můj profil</span>
              </Link>
              <Link
                to="/venues/manage"
                onClick={onClose}
                className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-900"
              >
                <StoreIcon className="h-4 w-4 text-slate-400" />
                <span>Moje herny</span>
              </Link>
              <Link
                to="/venues/loans"
                onClick={onClose}
                className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-900"
              >
                <DiceIcon className="h-4 w-4 text-slate-400" />
                <span>Moje výpůjčky</span>
              </Link>
              {user.role === 'ADMIN' && (
                <Link
                  to="/admin"
                  onClick={onClose}
                  className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-amber-300 hover:bg-amber-500/10"
                >
                  <ShieldIcon className="h-4 w-4 text-amber-400" />
                  <span>Administrace</span>
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                onClose()
                onLogin()
              }}
              className="flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-semibold text-slate-200"
            >
              Přihlásit se
            </button>
            <button
              type="button"
              onClick={() => {
                onClose()
                onRegister()
              }}
              className="flex items-center justify-center rounded-xl bg-slate-800 py-2.5 text-sm font-semibold text-white"
            >
              Registrace
            </button>
          </div>
        )}
      </div>
    </nav>
  )
}
