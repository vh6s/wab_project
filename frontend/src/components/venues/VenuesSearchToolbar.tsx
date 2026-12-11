import type { FormEvent } from 'react'
import { ListViewIcon, MapIcon, NavigationIcon } from './VenueIcons'
import type { VenuesViewMode } from '../../hooks/useVenuesCatalog'

interface VenuesSearchToolbarProps {
  searchInput: string
  onSearchInputChange: (value: string) => void
  onSearchSubmit: (event: FormEvent) => void
  cities: string[]
  selectedCity: string
  onSelectCity: (city: string) => void
  hasTablesOnly: boolean
  onToggleTablesOnly: () => void
  hasRentalsOnly: boolean
  onToggleRentalsOnly: () => void
  hasUserLocation: boolean
  geoLoading: boolean
  geoError: string | null
  radiusKm: number
  onRadiusChange: (km: number) => void
  onToggleNearMe: () => void
  viewMode: VenuesViewMode
  onViewModeChange: (mode: VenuesViewMode) => void
  hasActiveFilters: boolean
  onResetFilters: () => void
}

const RADIUS_OPTIONS = [10, 25, 50, 100]

export function VenuesSearchToolbar({
  searchInput,
  onSearchInputChange,
  onSearchSubmit,
  cities,
  selectedCity,
  onSelectCity,
  hasTablesOnly,
  onToggleTablesOnly,
  hasRentalsOnly,
  onToggleRentalsOnly,
  hasUserLocation,
  geoLoading,
  geoError,
  radiusKm,
  onRadiusChange,
  onToggleNearMe,
  viewMode,
  onViewModeChange,
  hasActiveFilters,
  onResetFilters,
}: VenuesSearchToolbarProps) {
  return (
    <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
      <form onSubmit={onSearchSubmit} className="flex flex-col gap-2.5 sm:flex-row">
        <label htmlFor="venue-search" className="sr-only">Hledat hernu, město nebo deskovou hru</label>
        <input
          id="venue-search"
          type="search"
          value={searchInput}
          onChange={(event) => onSearchInputChange(event.target.value)}
          placeholder="Název herny, město, ulice nebo konkrétní hra…"
          className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={geoLoading}
            aria-pressed={hasUserLocation}
            aria-busy={geoLoading}
            onClick={onToggleNearMe}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition ${
              hasUserLocation
                ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-sky-500/50 hover:text-sky-300'
            }`}
          >
            <NavigationIcon className="h-4 w-4" />
            {geoLoading ? 'Zjišťuji polohu…' : hasUserLocation ? 'V mém okolí ✓' : 'V mém okolí'}
          </button>
          <button
            type="submit"
            className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            Hledat
          </button>
        </div>
      </form>

      {geoError && <p role="alert" className="text-xs text-rose-300">{geoError}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {hasUserLocation && (
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs text-sky-200">
              <span>Okruh:</span>
              <select
                value={radiusKm}
                onChange={(event) => onRadiusChange(Number(event.target.value))}
                className="bg-transparent font-bold text-white focus:outline-none"
              >
                {RADIUS_OPTIONS.map((km) => (
                  <option key={km} value={km} className="bg-slate-900">
                    do {km} km
                  </option>
                ))}
              </select>
            </label>
          )}

          <button
            type="button"
            aria-pressed={hasTablesOnly}
            onClick={onToggleTablesOnly}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              hasTablesOnly
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-600'
            }`}
          >
            Rezervace stolů
          </button>

          <button
            type="button"
            aria-pressed={hasRentalsOnly}
            onClick={onToggleRentalsOnly}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              hasRentalsOnly
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-600'
            }`}
          >
            Půjčovna her domů
          </button>

          {cities.length > 0 && (
            <select
              aria-label="Filtrovat podle města"
              value={selectedCity}
              onChange={(event) => onSelectCity(event.target.value)}
              className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 focus:border-amber-500 focus:outline-none"
            >
              <option value="">Všechna města ({cities.length})</option>
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-xs font-medium text-slate-400 underline hover:text-amber-300"
            >
              Vymazat filtry
            </button>
          )}
        </div>

        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1" role="group" aria-label="Zobrazení heren">
          <button
            type="button"
            aria-pressed={viewMode === 'combined'}
            onClick={() => onViewModeChange('combined')}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              viewMode === 'combined' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Mapa a herny
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'list'}
            onClick={() => onViewModeChange('list')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              viewMode === 'list' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <ListViewIcon className="h-3.5 w-3.5" />
            Seznam
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'map'}
            onClick={() => onViewModeChange('map')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              viewMode === 'map' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            Mapa
          </button>
        </div>
      </div>
    </section>
  )
}
