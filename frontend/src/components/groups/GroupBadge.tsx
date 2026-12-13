import { Link } from '@tanstack/react-router'
import type { GroupSummary } from '../../types/api'
import { LockIcon, UsersIcon } from '../icons'

interface GroupBadgeProps {
  group: GroupSummary
  isMembersOnly?: boolean
  asLink?: boolean
  className?: string
}

export function GroupBadge({
  group,
  isMembersOnly = false,
  asLink = true,
  className = '',
}: GroupBadgeProps) {
  const baseClass = `inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-300 ${className}`

  const content = (
    <>
      <UsersIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate max-w-[180px]">{group.name}</span>
      {(group.visibility === 'PRIVATE' || isMembersOnly) && (
        <LockIcon aria-hidden="true" className="h-3 w-3 shrink-0 opacity-80" />
      )}
    </>
  )

  if (!asLink) {
    return <span className={baseClass}>{content}</span>
  }

  return (
    <Link
      to="/community/$groupId"
      params={{ groupId: group.id }}
      className={`${baseClass} transition-colors hover:border-amber-400 hover:bg-amber-500/20 hover:text-amber-200`}
    >
      {content}
    </Link>
  )
}
