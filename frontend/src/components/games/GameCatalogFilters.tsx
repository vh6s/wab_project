import { SearchIcon } from '../icons'

export type CollectionFilterTab = 'all' | 'owned' | 'favorites' | 'wishlist'
export type GameSubdomainFilter =
  | 'ALL'
  | 'strategy'
  | 'family'
  | 'party'
  | 'thematic'
  | 'wargames'
  | 'abstracts'
  | 'cgs'
  | 'children'
export type GameSortOption =
  | 'rank'
  | 'rating'
  | 'average'
  | 'popular'
  | 'year_desc'
  | 'title_asc'
  | 'title_desc'

interface GameCatalogFiltersProps {
  search: string
  onSearchChange: (val: string) => void
  subdomain: GameSubdomainFilter
  onSubdomainChange: (val: GameSubdomainFilter) => void
  sort: GameSortOption
  onSortChange: (val: GameSortOption) => void
  expansionFilter: 'false' | 'all' | 'true'
  onExpansionFilterChange: (val: 'false' | 'all' | 'true') => void
  filterTab: CollectionFilterTab
  onFilterTabChange: (val: CollectionFilterTab) => void
  isAuthenticated: boolean
  totalCount: number
  counts: {
    owned: number
    favorites: number
    wishlist: number
  }
  hasActiveFilters: boolean
  onResetFilters: () => void
}

const SUBDOMAIN_OPTIONS: Array<{ id: GameSubdomainFilter; label: string }> = [
  { id: 'ALL', label: 'Všechny žánry' },
  { id: 'strategy', label: 'Strategické' },
  { id: 'family', label: 'Rodinné' },
  { id: 'party', label: 'Párty hry' },
  { id: 'thematic', label: 'Tematické' },
  { id: 'wargames', label: 'Válečné' },
  { id: 'abstracts', label: 'Abstraktní' },
  { id: 'cgs', label: 'Sběratelské a karetní' },
  { id: 'children', label: 'Dětské' },
]

export function GameCatalogFilters({
  search,
  onSearchChange,
  subdomain,
  onSubdomainChange,
  sort,
  onSortChange,
  expansionFilter,
  onExpansionFilterChange,
  filterTab,
  onFilterTabChange,
  isAuthenticated,
  totalCount,
  counts,
  hasActiveFilters,
  onResetFilters,
}: GameCatalogFiltersProps) {
  const collectionTabs: Array<{ id: CollectionFilterTab; label: string; count?: number; authOnly?: boolean }> = [
    { id: 'all', label: 'Celý katalog', count: totalCount },
    { id: 'owned', label: 'Moje vlastněné', count: counts.owned, authOnly: true },
    { id: 'favorites', label: 'Oblíbené', count: counts.favorites, authOnly: true },
    { id: 'wishlist', label: 'Chci hrát', count: counts.wishlist, authOnly: true },
  ]

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-[#0d111a] p-4 sm:p-5 space-y-4">
      {/* Row 1: Search + Sort + Base/Expansion Filter */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="relative md:col-span-6">
          <label htmlFor="games-search" className="sr-only">
            Hledat deskovou hru
          </label>
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="games-search"
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Hledat hru podle názvu nebo čísla..."
            className="w-full rounded-xl border border-slate-800 bg-[#121723] py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-400 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div className="md:col-span-3">
          <label htmlFor="games-sort" className="sr-only">
            Řazení her
          </label>
          <select
            id="games-sort"
            value={sort}
            onChange={(e) => onSortChange(e.target.value as GameSortOption)}
            className="w-full rounded-xl border border-slate-800 bg-[#121723] px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
          >
            <option value="rank">Řadit: Světový žebříček (#1 →)</option>
            <option value="rating">Řadit: Vážené hodnocení</option>
            <option value="average">Řadit: Průměrné skóre ★</option>
            <option value="popular">Řadit: Nejvíce hodnocená</option>
            <option value="year_desc">Řadit: Nejnovější vydání</option>
            <option value="title_asc">Řadit: Název (A–Z)</option>
            <option value="title_desc">Řadit: Název (Z–A)</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="games-expansion" className="sr-only">
            Typ her
          </label>
          <select
            id="games-expansion"
            value={expansionFilter}
            onChange={(e) => onExpansionFilterChange(e.target.value as 'false' | 'all' | 'true')}
            className="w-full rounded-xl border border-slate-800 bg-[#121723] px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
          >
            <option value="false">Pouze základní hry</option>
            <option value="all">Vše (včetně rozšíření)</option>
            <option value="true">Pouze rozšíření</option>
          </select>
        </div>
      </div>

      {/* Row 2: Subdomain / Genre Pills */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtr podle žánru hry">
        {SUBDOMAIN_OPTIONS.map((opt) => {
          const active = subdomain === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSubdomainChange(opt.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'border border-slate-800 bg-[#121723] text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          )
        })}
      </div>

      {/* Row 3: Personal Collection Tabs & Clear Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtr her podle sbírky">
          {collectionTabs
            .filter((t) => !t.authOnly || isAuthenticated)
            .map((t) => {
              const isActive = filterTab === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onFilterTabChange(t.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-slate-800 text-amber-400 border border-amber-500/40 font-bold'
                      : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  {t.label} ({(t.count ?? 0).toLocaleString('cs-CZ')})
                </button>
              )
            })}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors"
          >
            Zrušit filtry ✕
          </button>
        )}
      </div>
    </div>
  )
}

