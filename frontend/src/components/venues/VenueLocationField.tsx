import { useEffect, useId, useState } from 'react'
import { api } from '../../lib/api'
import type { VenueProfile, VenueProfilesListResponse } from '../../types/venue'
import { StoreIcon } from '../icons'

type LocationSourceMode = 'venue' | 'custom'

interface VenueLocationFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  customPlaceholder: string
  maxLength?: number
}

function formatVenueLocation(venue: VenueProfile, maxLength?: number): string {
  const place = [venue.address, venue.city].filter(Boolean).join(', ')
  const formatted = place ? `${venue.name} (${place})` : venue.name
  if (!maxLength || formatted.length <= maxLength) return formatted
  return `${formatted.slice(0, maxLength - 1).trimEnd()}…`
}

async function fetchAllPublicVenues(): Promise<VenueProfile[]> {
  const pageSize = 100
  const allVenues: VenueProfile[] = []
  let offset = 0

  while (true) {
    const response = await api.get<VenueProfilesListResponse>('/venues', {
      limit: pageSize,
      offset,
    })
    allVenues.push(...response.venueProfiles)
    offset += response.venueProfiles.length
    if (
      response.venueProfiles.length < pageSize ||
      offset >= response.pagination.total
    ) {
      break
    }
  }

  return allVenues
}

export function VenueLocationField({
  id,
  label,
  value,
  onChange,
  customPlaceholder,
  maxLength = 200,
}: VenueLocationFieldProps) {
  const radioGroupName = useId()
  const [mode, setMode] = useState<LocationSourceMode>('venue')
  const [venues, setVenues] = useState<VenueProfile[]>([])
  const [selectedVenueId, setSelectedVenueId] = useState('')
  const [customLocation, setCustomLocation] = useState(value)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    setLoadError(null)

    fetchAllPublicVenues()
      .then((list) => {
        if (!isCancelled) {
          setVenues(list)
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setLoadError('Veřejné herny se nepodařilo načíst. Místo můžete zadat ručně.')
        }
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [])

  const selectedVenue = venues.find((venue) => venue.id === selectedVenueId) ?? null

  const handleModeChange = (nextMode: LocationSourceMode) => {
    setMode(nextMode)
    if (nextMode === 'venue') {
      onChange(selectedVenue ? formatVenueLocation(selectedVenue, maxLength) : '')
    } else {
      onChange(customLocation)
    }
  }

  const handleVenueSelect = (venueId: string) => {
    setSelectedVenueId(venueId)
    const venue = venues.find((item) => item.id === venueId)
    onChange(venue ? formatVenueLocation(venue, maxLength) : '')
  }

  const handleCustomChange = (nextValue: string) => {
    setCustomLocation(nextValue)
    onChange(nextValue)
  }

  return (
    <fieldset className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/50 p-4">
      <legend className="px-1 text-sm font-semibold text-slate-200">{label}</legend>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label
          className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
            mode === 'venue'
              ? 'border-amber-500 bg-amber-500/15 text-amber-200'
              : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600 hover:text-white'
          }`}
        >
          <input
            type="radio"
            name={radioGroupName}
            value="venue"
            checked={mode === 'venue'}
            onChange={() => handleModeChange('venue')}
            className="h-4 w-4 accent-amber-500"
          />
          <span>Vybrat veřejnou hernu</span>
        </label>

        <label
          className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
            mode === 'custom'
              ? 'border-amber-500 bg-amber-500/15 text-amber-200'
              : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600 hover:text-white'
          }`}
        >
          <input
            type="radio"
            name={radioGroupName}
            value="custom"
            checked={mode === 'custom'}
            onChange={() => handleModeChange('custom')}
            className="h-4 w-4 accent-amber-500"
          />
          <span>Zadat vlastní místo</span>
        </label>
      </div>

      {mode === 'venue' ? (
        <div className="space-y-2">
          <label htmlFor={id} className="sr-only">
            Vyberte veřejnou hernu
          </label>
          <select
            id={id}
            value={selectedVenueId}
            disabled={isLoading || venues.length === 0}
            onChange={(event) => handleVenueSelect(event.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none disabled:opacity-60"
          >
            <option value="">
              {isLoading
                ? 'Načítání veřejných heren…'
                : venues.length === 0
                  ? 'Zatím nejsou dostupné žádné veřejné herny'
                  : 'Vyberte hernu ze seznamu (volitelné)'}
            </option>
            {venues.map((venue) => {
              const subtitle = [venue.city, venue.address].filter(Boolean).join(', ')
              return (
                <option key={venue.id} value={venue.id}>
                  {subtitle ? `${venue.name} — ${subtitle}` : venue.name}
                </option>
              )
            })}
          </select>

          {loadError && (
            <p role="alert" className="text-xs text-rose-300">
              {loadError}
            </p>
          )}

          {selectedVenue && (
            <div className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs text-slate-300">
              <StoreIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div className="min-w-0">
                <p className="font-semibold text-white">{selectedVenue.name}</p>
                {(selectedVenue.address || selectedVenue.city) && (
                  <p className="text-slate-400">
                    {[selectedVenue.address, selectedVenue.city].filter(Boolean).join(', ')}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div>
          <label htmlFor={id} className="sr-only">
            Zadejte vlastní místo
          </label>
          <input
            id={id}
            type="text"
            maxLength={maxLength}
            value={customLocation}
            onChange={(event) => handleCustomChange(event.target.value)}
            placeholder={customPlaceholder}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>
      )}
    </fieldset>
  )
}
