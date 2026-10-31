import { Outlet, createFileRoute, Link, useRouterState } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { ShieldIcon } from '../components/icons'

export const Route = createFileRoute('/admin')({
  component: AdminLayout,
})

function AdminLayout() {
  const { user, isAuthenticated, isLoading } = useAuth()
  const routerState = useRouterState()
  const pathname = routerState.location.pathname

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
          <p className="text-xs text-slate-400">Ověřování administrátorského přístupu...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated || user?.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center space-y-4">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-2xl">
          🛡️
        </div>
        <h1 className="text-xl font-bold text-white">Přístup omezen</h1>
        <p className="text-sm text-slate-400">
          Tato sekce administrace je vyhrazena pouze pro administrátory portálu Deskoverz. Váš účet nedisponuje potřebnými oprávněními.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl bg-slate-800 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-700 transition-colors border border-slate-700"
          >
            Návrat na hlavní stránku
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-950 pb-20">
      {/* Admin Top Navigation & Header */}
      <div className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/20 to-amber-600/10 border border-amber-500/30 text-amber-400 shadow-md shadow-amber-500/10">
                <ShieldIcon className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-white tracking-tight">Administrátorský panel</h1>
                  <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-400">
                    Admin
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Správa obsahu komunity, schvalování herních rozšíření a moderace
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">Přihlášen jako správce:</span>
              <span className="font-semibold text-white bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700/60 font-mono">
                {user.username}
              </span>
            </div>
          </div>

          {/* Navigation Sub-Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-slate-800/60">
            <Link
              to="/admin"
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                pathname === '/admin' || pathname === '/admin/'
                  ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20 font-bold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <span>🧩</span>
              <span>Schvalování pluginů</span>
            </Link>

            <div
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium text-slate-500 cursor-not-allowed select-none opacity-60"
              title="Tato sekce se připravuje"
            >
              <span>👥</span>
              <span>Správa uživatelů</span>
              <span className="text-[9px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded">Připravujeme</span>
            </div>

            <div
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium text-slate-500 cursor-not-allowed select-none opacity-60"
              title="Tato sekce se připravuje"
            >
              <span>🚩</span>
              <span>Hlášení & Moderace</span>
              <span className="text-[9px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded">Připravujeme</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </div>
    </div>
  )
}

