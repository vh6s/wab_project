import { createFileRoute, Link } from '@tanstack/react-router'
import { StoreIcon } from '../components/icons'
import { VenueCatalogCard } from '../components/venues/VenueCatalogCard'
import { VenuesInteractiveMap } from '../components/venues/VenuesInteractiveMap'
import { VenuesSearchToolbar } from '../components/venues/VenuesSearchToolbar'
import { useAuth } from '../context/AuthContext'
import { useVenuesCatalog } from '../hooks/useVenuesCatalog'

export const Route = createFileRoute('/venues/')({ component: VenuesPage })

function VenuesPage() {
  const { isAuthenticated } = useAuth()
  const catalog = useVenuesCatalog()
  const hasActiveFilters = Boolean(
    catalog.search ||
      catalog.selectedCity ||
      catalog.hasTablesOnly ||
      catalog.hasRentalsOnly ||
      catalog.userLocation
  )

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            <StoreIcon className="h-4 w-4" />
            Herny a herní kavárny
          </div>
          <h1 className="mt-3 text-3xl font-extrabold text-white">Objevte herny</h1>
          <p className="mt-1 text-sm text-slate-400">
            Najděte nejbližší deskohernu na mapě, rezervujte stůl na konkrétní den nebo si půjčte hru domů.
          </p>
        </div>
        {isAuthenticated && (
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
            <Link
              to="/venues/loans"
              className="inline-flex w-full sm:w-auto items-center justify-center rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
            >
              Moje rezervace a výpůjčky
            </Link>
            <Link
              to="/venues/manage"
              className="inline-flex w-full sm:w-auto items-center justify-center rounded-xl bg-amber-500/15 border border-amber-500/40 px-4 py-2.5 text-sm font-semibold text-amber-300 hover:bg-amber-500/25"
            >
              Správa mých heren
            </Link>
          </div>
        )}
      </header>

      <VenuesSearchToolbar
        searchInput={catalog.searchInput}
        onSearchInputChange={catalog.setSearchInput}
        onSearchSubmit={catalog.handleSearch}
        cities={catalog.cities}
        selectedCity={catalog.selectedCity}
        onSelectCity={catalog.setSelectedCity}
        hasTablesOnly={catalog.hasTablesOnly}
        onToggleTablesOnly={catalog.toggleHasTablesOnly}
        hasRentalsOnly={catalog.hasRentalsOnly}
        onToggleRentalsOnly={catalog.toggleHasRentalsOnly}
        hasUserLocation={Boolean(catalog.userLocation)}
        geoLoading={catalog.geoLoading}
        geoError={catalog.geoError}
        radiusKm={catalog.radiusKm}
        onRadiusChange={catalog.setRadiusKm}
        onToggleNearMe={catalog.toggleNearMe}
        viewMode={catalog.viewMode}
        onViewModeChange={catalog.setViewMode}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={catalog.resetAllFilters}
      />

      {catalog.errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          {catalog.errorMessage}
        </p>
      )}

      {catalog.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Načítání heren">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-48 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/70" />
          ))}
        </div>
      ) : catalog.venueProfiles.length === 0 ? (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center">
          <StoreIcon className="mx-auto h-10 w-10 text-amber-400" />
          <h2 className="mt-3 text-lg font-bold text-white">Žádné herny neodpovídají filtru</h2>
          <p className="mt-1 text-sm text-slate-400">
            Zkuste upravit hledané město, zvětšit okruh nebo zobrazit všechny herny.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={catalog.resetAllFilters}
              className="mt-4 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              Zobrazit všechny herny
            </button>
          )}
        </section>
      ) : (
        <div className="space-y-6">
          {catalog.viewMode !== 'list' && (
            <VenuesInteractiveMap
              venues={catalog.venueProfiles}
              selectedVenueId={catalog.selectedVenueId}
              onSelectVenue={catalog.setSelectedVenueId}
              userLocation={catalog.userLocation}
              heightClassName={
                catalog.viewMode === 'map'
                  ? 'h-[420px] sm:h-[560px]'
                  : 'h-[360px] sm:h-[440px] lg:h-[480px]'
              }
            />
          )}

          {catalog.viewMode !== 'map' && (
            <div className="space-y-5">
              <div className="flex items-end justify-between gap-3 border-b border-slate-800 pb-3">
                <h2 className="text-xl font-bold text-white">Nalezené herny</h2>
                <p className="text-sm text-slate-400">Počet výsledků: {catalog.total}</p>
              </div>

              <section aria-label="Seznam heren" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {catalog.venueProfiles.map((venue) => (
                  <VenueCatalogCard
                    key={venue.id}
                    venue={venue}
                    isSelected={catalog.selectedVenueId === venue.id}
                    showMapAction={true}
                    onFocusMap={catalog.focusVenueOnMap}
                  />
                ))}
              </section>

              <nav aria-label="Stránkování heren" className="flex flex-col gap-3 border-t border-slate-800 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm text-slate-400">
                  Zobrazeno {catalog.offset + 1}–{Math.min(catalog.offset + catalog.venueProfiles.length, catalog.total)} z {catalog.total}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={catalog.offset === 0}
                    onClick={() => catalog.setOffset(Math.max(0, catalog.offset - catalog.pageLimit))}
                    className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:border-amber-500/50 disabled:opacity-40"
                  >
                    Předchozí
                  </button>
                  <button
                    type="button"
                    disabled={catalog.offset + catalog.pageLimit >= catalog.total}
                    onClick={() => catalog.setOffset(catalog.offset + catalog.pageLimit)}
                    className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:border-amber-500/50 disabled:opacity-40"
                  >
                    Další
                  </button>
                </div>
              </nav>
            </div>
          )}
        </div>
      )}
    </main>
  )
}
