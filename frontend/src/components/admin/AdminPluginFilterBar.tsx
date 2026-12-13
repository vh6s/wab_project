import type { PluginStatus } from '../../types/plugin'
import type { Game } from '../../types/api'
import { SearchIcon } from '../icons'

export interface AdminPluginFilterBarProps {
  statusFilter: 'ALL' | PluginStatus
  onSelectStatus: (status: 'ALL' | PluginStatus) => void
  countPending: number
  countApproved: number
  countRejected: number
  countTotal: number
  search: string
  onSearchChange: (val: string) => void
  selectedGameId: string
  onGameSelect: (id: string) => void
  games: Game[]
  hasFilters: boolean
  onResetFilters: () => void
}

export function AdminPluginFilterBar({
  statusFilter,
  onSelectStatus,
  countPending,
  countApproved,
  countRejected,
  countTotal,
  search,
  onSearchChange,
  selectedGameId,
  onGameSelect,
  games,
  hasFilters,
  onResetFilters,
}: AdminPluginFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => onSelectStatus('PENDING')}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded font-medium transition-colors ${
            statusFilter === 'PENDING' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-amber-400 hover:bg-amber-500/10'
          }`}
        >
          {countPending > 0 && <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />}
          <span>K posouzení</span>
          <span className="font-bold">({countPending})</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectStatus('APPROVED')}
          className={`px-2.5 py-1.5 rounded font-medium transition-colors ${
            statusFilter === 'APPROVED' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-emerald-400 hover:bg-emerald-500/10'
          }`}
        >
          Schválené <span className="opacity-75">({countApproved})</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectStatus('REJECTED')}
          className={`px-2.5 py-1.5 rounded font-medium transition-colors ${
            statusFilter === 'REJECTED' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-rose-400 hover:bg-rose-500/10'
          }`}
        >
          Zamítnuté <span className="opacity-75">({countRejected})</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectStatus('ALL')}
          className={`px-2.5 py-1.5 rounded font-medium transition-colors ${
            statusFilter === 'ALL' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          Všechny <span className="opacity-75">({countTotal})</span>
        </button>
      </div>

      <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[160px] sm:flex-initial">
          <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filtrovat..."
            className="w-full sm:w-52 rounded bg-slate-950 border border-slate-800 py-1.5 pl-7 pr-6 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
            >
              ✕
            </button>
          )}
        </div>

        <select
          value={selectedGameId}
          onChange={(e) => onGameSelect(e.target.value)}
          className="flex-1 sm:flex-initial rounded bg-slate-950 border border-slate-800 py-1.5 px-2 text-xs text-slate-300 focus:border-amber-500 focus:outline-none"
        >
          <option value="">Všechny hry</option>
          {games.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>

        {hasFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="text-slate-400 hover:text-white px-2 py-1.5"
            title="Zrušit filtry"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  )
}

