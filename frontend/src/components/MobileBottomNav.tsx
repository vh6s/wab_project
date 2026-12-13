import { Link } from '@tanstack/react-router'
import {
  DiceIcon,
  ShoppingBagIcon,
  StoreIcon,
  SwordsIcon,
  UserIcon,
} from './icons'

const MOBILE_TABS = [
  { label: 'Stoly', to: '/sessions', icon: SwordsIcon },
  { label: 'Hry', to: '/games', icon: DiceIcon },
  { label: 'Herny', to: '/venues', icon: StoreIcon },
  { label: 'Bazar', to: '/market', icon: ShoppingBagIcon },
  { label: 'Profil', to: '/profile', icon: UserIcon },
] as const

export function MobileBottomNav() {
  return (
    <nav
      aria-label="Rychlá mobilní navigace"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800 bg-slate-950/95 backdrop-blur safe-bottom lg:hidden"
    >
      <div className="grid grid-cols-5">
        {MOBILE_TABS.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.to}
              to={item.to}
              className="flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium text-slate-400 transition-colors hover:text-white"
              activeProps={{
                className: 'text-amber-400 font-semibold',
              }}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
