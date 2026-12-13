import { Link } from '@tanstack/react-router'
import { LockIcon, UsersIcon } from '../icons'

interface GroupMembersOnlyGateProps {
  group: { id: string; name: string }
  entityLabel: 'herní stůl' | 'turnaj'
  backTo: '/sessions' | '/tournaments'
  backLabel: string
}

export function GroupMembersOnlyGate({
  group,
  entityLabel,
  backTo,
  backLabel,
}: GroupMembersOnlyGateProps) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-14 text-center">
      <div className="rounded-2xl border border-amber-500/30 bg-slate-900/80 p-8 space-y-5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
          <LockIcon aria-hidden="true" className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold text-white">Pouze pro členy skupiny</h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Tento {entityLabel} je určen výhradně pro členy skupiny{' '}
            <strong className="text-white">{group.name}</strong>. Připojte se ke skupině a získáte
            okamžitý přístup.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/community/$groupId"
            params={{ groupId: group.id }}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
          >
            <UsersIcon aria-hidden="true" className="h-4 w-4" />
            <span>Přejít do skupiny {group.name}</span>
          </Link>
          <Link
            to={backTo}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            {backLabel}
          </Link>
        </div>
      </div>
    </main>
  )
}
