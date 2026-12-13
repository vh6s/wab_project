import { Outlet, createFileRoute, Link, useRouterState } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'

export const Route = createFileRoute('/admin')({
  component: AdminLayout,
})

function AdminLayout() {
  const { user, isAuthenticated, isLoading } = useAuth()
  const routerState = useRouterState()
  const pathname = routerState.location.pathname

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
          <span>Ověřování oprávnění...</span>
        </div>
      </div>
    )
  }

  if (!isAuthenticated || user?.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <div className="text-3xl">🛡️</div>
        <h1 className="text-lg font-bold text-white">Přístup do administrace je omezen</h1>
        <p className="text-xs text-slate-400">
          Tato sekce je vyhrazena pouze pro administrátory portálu.
        </p>
        <Link
          to="/"
          className="inline-block rounded-lg bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          ← Návrat na hlavní stránku
        </Link>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-slate-950 pb-12">
      {/* Slim Admin Header Bar */}
      <div className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-16 z-30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
            {/* Title & Tabs */}
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3 sm:gap-6">
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-xs font-bold text-white tracking-wide uppercase">Administrace</span>
                <span className="rounded bg-amber-500/15 text-amber-400 text-[10px] font-bold px-1.5 py-0.2 border border-amber-500/30">
                  Správce
                </span>
              </div>

              <nav aria-label="Navigace administrace" className="flex min-w-0 max-w-full items-center gap-1 overflow-x-auto no-scrollbar whitespace-nowrap">
                <Link
                  to="/admin"
                  className={`px-2.5 py-1.5 rounded text-xs font-semibold transition-colors ${
                    pathname === '/admin' || pathname === '/admin/'
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  Pluginy
                </Link>

                <Link
                  to="/admin/venues"
                  className={`px-2.5 py-1.5 rounded text-xs font-semibold transition-colors ${
                    pathname === '/admin/venues'
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  Herny
                </Link>

                <span
                  className="px-2.5 py-1.5 rounded text-xs text-slate-600 cursor-not-allowed select-none"
                  title="Připravujeme"
                >
                  Uživatelé
                </span>

                <span
                  className="px-2.5 py-1.5 rounded text-xs text-slate-600 cursor-not-allowed select-none"
                  title="Připravujeme"
                >
                  Moderace
                </span>
              </nav>
            </div>

            {/* User & Back link */}
            <div className="flex shrink-0 items-center gap-4 text-xs">
              <span className="text-slate-400 hidden sm:inline">
                Správce: <strong className="text-slate-200">{user.username}</strong>
              </span>

              <Link
                to="/"
                className="text-slate-400 hover:text-amber-400 transition-colors font-medium whitespace-nowrap"
              >
                ← Zpět na portál
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <Outlet />
      </div>
    </div>
  )
}
