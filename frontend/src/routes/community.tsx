import { createFileRoute, Link } from '@tanstack/react-router'
import { UsersIcon } from '../components/icons'

export const Route = createFileRoute('/community')({ component: CommunityPage })

function CommunityPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Herní skupiny a kluby</h1>
        <p className="text-sm text-slate-300 mt-1">
          Místní herní kluby, skupiny a vyhledávání spoluhráčů.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center space-y-4">
        <UsersIcon className="mx-auto h-10 w-10 text-amber-400" />
        <h2 className="text-lg font-bold text-white">Tato sekce se připravuje</h2>
        <p className="text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
          Zakládání herních klubů a skupin bude brzy k dispozici.
        </p>
        <div className="pt-2">
          <Link
            to="/sessions"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            Najít spoluhráče u herních stolů
          </Link>
        </div>
      </div>
    </div>
  )
}
