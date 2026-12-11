import { Link } from '@tanstack/react-router'
import { formatDistanceKm, getEffectiveVenueCoordinates, getVenueOpenStatus } from '../../lib/venue-geo'
import type { VenueProfile } from '../../types/venue'
import { MapPinIcon } from './VenueIcons'

interface VenueCatalogCardProps {
  venue: VenueProfile
  isSelected: boolean
  showMapAction: boolean
  onFocusMap: (venueId: string) => void
}

export function VenueCatalogCard({
  venue,
  isSelected,
  showMapAction,
  onFocusMap,
}: VenueCatalogCardProps) {
  const openStatus = getVenueOpenStatus(venue.openingHours, venue.timeZone)
  const distanceLabel = formatDistanceKm(venue.distanceKm)
  const tableCount = venue.tables?.length ?? 0
  const rentalCount = venue.games.filter((g) => g.availableToRent).length
  const hasCoords = Boolean(getEffectiveVenueCoordinates(venue))

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
        isSelected
          ? 'border-amber-500/70 bg-slate-900 shadow-lg shadow-amber-500/5'
          : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
      }`}
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white">{venue.name}</h2>
            <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
              <MapPinIcon className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>{[venue.address, venue.city].filter(Boolean).join(', ') || 'Místo neuvedeno'}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {distanceLabel && (
              <span className="rounded-full border border-sky-500/30 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
                {distanceLabel}
              </span>
            )}
            {openStatus.tone !== 'unknown' && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  openStatus.tone === 'open'
                    ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                    : openStatus.tone === 'soon'
                      ? 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                      : 'border-slate-700 bg-slate-800 text-slate-400'
                }`}
              >
                {openStatus.label}
              </span>
            )}
          </div>
        </div>

        {venue.description && (
          <p className="mt-3 line-clamp-2 text-sm text-slate-300">{venue.description}</p>
        )}

        <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-300">
          <span className="rounded-lg bg-slate-950 px-2.5 py-1 border border-slate-800">
            🎲 {venue.games.length} {venue.games.length === 1 ? 'hra' : 'her'}
          </span>
          {tableCount > 0 && (
            <span className="rounded-lg bg-slate-950 px-2.5 py-1 border border-slate-800">
              🪑 {tableCount} {tableCount === 1 ? 'stůl k rezervaci' : 'stolů k rezervaci'}
            </span>
          )}
          {rentalCount > 0 && (
            <span className="rounded-lg bg-slate-950 px-2.5 py-1 border border-slate-800">
              📦 {rentalCount} k půjčení
            </span>
          )}
        </div>

        {venue.games.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {venue.games.slice(0, 3).map((item) => (
              <span
                key={item.gameId}
                className="rounded-md bg-slate-800/80 px-2 py-0.5 text-[11px] text-slate-300"
              >
                {item.game.title}
              </span>
            ))}
            {venue.games.length > 3 && (
              <span className="px-1 py-0.5 text-[11px] text-slate-500">
                +{venue.games.length - 3} dalších
              </span>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800/80">
        <Link
          to="/venues/$venueProfileId"
          params={{ venueProfileId: venue.id }}
          className="inline-flex rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
        >
          Detail a rezervace
        </Link>
        {showMapAction && hasCoords && (
          <button
            type="button"
            onClick={() => onFocusMap(venue.id)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
          >
            <MapPinIcon className="h-3.5 w-3.5" />
            Na mapě
          </button>
        )}
      </div>
    </article>
  )
}
