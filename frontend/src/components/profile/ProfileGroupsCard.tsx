import { Link } from '@tanstack/react-router'
import type { GameGroup } from '../../types/api'
import { LockIcon, UsersIcon } from '../icons'

interface ProfileGroupsCardProps {
  groups: Array<{
    role: 'OWNER' | 'MEMBER'
    joinedAt: string
    group: GameGroup
  }>
}

export function ProfileGroupsCard({ groups }: ProfileGroupsCardProps) {
  return (
    <section
      aria-labelledby="profile-groups-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <UsersIcon aria-hidden="true" className="h-5 w-5 text-amber-400" />
          <h2 id="profile-groups-heading" className="text-lg font-bold text-white">
            Moje herní skupiny ({groups.length})
          </h2>
        </div>
        <Link to="/community" className="text-xs font-semibold text-amber-400 hover:text-amber-300">
          Procházet skupiny →
        </Link>
      </div>

      {groups.length === 0 ? (
        <p className="text-sm text-slate-400">
          Zatím nejste členem žádné herní skupiny. Připojte se ke skupině a pořádejte společné
          herní stoly nebo klubové turnaje.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map(({ role, group }) => (
            <Link
              key={group.id}
              to="/community/$groupId"
              params={{ groupId: group.id }}
              className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-4 transition-colors hover:border-amber-500/50"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-bold text-white group-hover:text-amber-400">
                    {group.name}
                  </span>
                  {group.visibility === 'PRIVATE' && (
                    <LockIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  )}
                </div>
                <p className="line-clamp-2 text-xs text-slate-400">
                  {group.description || 'Herní skupina bez popisu.'}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400">
                <span>
                  {group._count.members} {group._count.members === 1 ? 'člen' : 'členů'}
                </span>
                <span className="font-semibold text-amber-300">
                  {role === 'OWNER' ? 'Vlastník' : 'Člen'}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
