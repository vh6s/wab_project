import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { User } from '../types/api'
import { DiceIcon, ShieldIcon, StoreIcon, UserIcon } from './icons'

interface UserProfileMenuProps {
  user: User
  onLogout: () => void
}

export function UserProfileMenu({ user, onLogout }: UserProfileMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const closeMenu = () => setIsOpen(false)

  return (
    <div ref={containerRef} className="relative pl-2 border-l border-slate-800">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="Nabídka uživatelského profilu"
        className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-sm font-semibold transition-colors ${
          isOpen
            ? 'border-amber-500/40 bg-slate-900 text-amber-300'
            : 'border-slate-800 bg-slate-900/60 text-slate-200 hover:border-slate-700 hover:bg-slate-900 hover:text-white'
        }`}
      >
        {user.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={user.username}
            className="h-6 w-6 shrink-0 rounded-full border border-slate-700 object-cover"
          />
        ) : (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-950 text-slate-400">
            <UserIcon className="h-3.5 w-3.5" />
          </span>
        )}
        <span className="max-w-[110px] truncate">{user.username}</span>
        <svg
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Uživatelské menu"
          className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-800 bg-slate-950/95 p-1.5 shadow-2xl backdrop-blur"
        >
          <div className="border-b border-slate-800 px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-white">{user.username}</p>
            <p className="truncate text-xs text-slate-400">{user.email}</p>
          </div>

          <div className="py-1 space-y-0.5">
            <Link
              to="/profile"
              role="menuitem"
              onClick={closeMenu}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-900 hover:text-amber-300"
            >
              <UserIcon className="h-4 w-4 text-slate-400" />
              <span>Můj profil</span>
            </Link>

            <Link
              to="/venues/manage"
              role="menuitem"
              onClick={closeMenu}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-900 hover:text-amber-300"
            >
              <StoreIcon className="h-4 w-4 text-slate-400" />
              <span>Moje herny</span>
            </Link>

            <Link
              to="/venues/loans"
              role="menuitem"
              onClick={closeMenu}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-900 hover:text-amber-300"
            >
              <DiceIcon className="h-4 w-4 text-slate-400" />
              <span>Moje výpůjčky</span>
            </Link>

            {user.role === 'ADMIN' && (
              <Link
                to="/admin"
                role="menuitem"
                onClick={closeMenu}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-amber-300 transition-colors hover:bg-amber-500/10"
              >
                <ShieldIcon className="h-4 w-4 text-amber-400" />
                <span>Administrace</span>
              </Link>
            )}
          </div>

          <div className="border-t border-slate-800 pt-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                closeMenu()
                onLogout()
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-300 transition-colors hover:bg-rose-500/10"
            >
              <span>Odhlásit se</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
