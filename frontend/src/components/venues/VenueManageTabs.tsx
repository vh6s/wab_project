import type { KeyboardEvent } from 'react'

export type VenueManageTabId =
  | 'settings'
  | 'schedule'
  | 'games'
  | 'bookings'
  | 'team'
  | 'loans'
  | 'statistics'

export interface VenueManageTab {
  id: VenueManageTabId
  label: string
  badge?: number
}

interface VenueManageTabsProps {
  tabs: VenueManageTab[]
  activeTab: VenueManageTabId
  onSelectTab: (tabId: VenueManageTabId) => void
}

export function VenueManageTabs({ tabs, activeTab, onSelectTab }: VenueManageTabsProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null

    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % tabs.length
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1
    }

    if (nextIndex === null) return

    event.preventDefault()
    const nextTab = tabs[nextIndex]
    if (!nextTab) return
    onSelectTab(nextTab.id)
    document.getElementById(`venue-tab-${nextTab.id}`)?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label="Sekce správy herny"
      className="flex flex-nowrap sm:flex-wrap items-end gap-1 overflow-x-auto no-scrollbar border-b border-slate-800 px-1 pt-1"
    >
      {tabs.map((tab, index) => {
        const isActive = tab.id === activeTab
        return (
          <button
            key={tab.id}
            id={`venue-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls={`venue-tabpanel-${tab.id}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onSelectTab(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`relative -mb-px flex shrink-0 items-center gap-2 rounded-t-xl border px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              isActive
                ? 'border-slate-800 border-b-slate-900 bg-slate-900/90 text-amber-300 shadow-[inset_0_2px_0_0_rgb(245,158,11)]'
                : 'border-transparent bg-slate-950/40 text-slate-400 hover:border-slate-800/70 hover:bg-slate-900/50 hover:text-slate-200'
            }`}
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined && tab.badge > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-xs font-medium leading-none ${
                  isActive
                    ? 'bg-amber-500/20 text-amber-200'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
