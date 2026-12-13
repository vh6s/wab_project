import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { LngLatBounds, Map as MapLibreMap, Marker, NavigationControl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  formatDistanceKm,
  getEffectiveVenueCoordinates,
  getVenueOpenStatus,
} from '../../lib/venue-geo'
import {
  configureVenueMapWorker,
  getDefaultCzechMapLngLat,
  getMapAnimationDuration,
  toMapLngLat,
  VENUE_MAP_LOCALE,
  VENUE_MAP_STYLES,
  type VenueMapStyle,
} from '../../lib/venue-map'
import type { VenueProfile } from '../../types/venue'
import { MapPinIcon } from './VenueIcons'

interface VenuesInteractiveMapProps {
  venues: VenueProfile[]
  selectedVenueId: string | null
  onSelectVenue: (venueId: string) => void
  userLocation: { latitude: number; longitude: number } | null
  heightClassName?: string
  showSelectedOverlay?: boolean
}

type MapStatus = 'loading' | 'ready' | 'error'

function createVenueMarkerElement(
  venueName: string,
  isSelected: boolean,
  isApproximate: boolean,
  onClick: () => void
): HTMLDivElement {
  // Keep the outer wrapper free of CSS transforms/transitions because MapLibre
  // positions markers by updating `transform` on this root element directly.
  const wrapper = document.createElement('div')
  wrapper.className = 'flex items-center justify-center'
  wrapper.style.zIndex = isSelected ? '2' : '1'

  const button = document.createElement('button')
  button.type = 'button'
  button.className = [
    'flex cursor-pointer items-center justify-center rounded-full border-2 shadow-lg transition-transform duration-150 hover:scale-110 focus-visible:scale-110 motion-reduce:transition-none motion-reduce:hover:scale-100',
    isSelected
      ? 'h-9 w-9 border-amber-100 bg-amber-500 text-slate-950'
      : 'h-7 w-7 border-amber-400 bg-slate-900 text-amber-400',
    isApproximate ? 'border-dashed' : '',
  ].join(' ')
  button.setAttribute('aria-label', `${venueName}${isApproximate ? ', přibližná poloha' : ''}`)
  button.setAttribute('aria-pressed', String(isSelected))
  button.addEventListener('click', (event) => {
    event.stopPropagation()
    onClick()
  })

  const dot = document.createElement('span')
  dot.className = 'h-2.5 w-2.5 rounded-full bg-current'
  dot.setAttribute('aria-hidden', 'true')
  button.append(dot)
  wrapper.append(button)
  return wrapper
}

function createUserMarkerElement(): HTMLDivElement {
  const element = document.createElement('div')
  element.className = 'h-5 w-5 rounded-full border-[3px] border-slate-950 bg-sky-400 shadow-[0_0_0_6px_rgba(56,189,248,0.28)]'
  element.setAttribute('aria-hidden', 'true')
  return element
}

export function VenuesInteractiveMap({
  venues,
  selectedVenueId,
  onSelectVenue,
  userLocation,
  heightClassName = 'h-[460px]',
  showSelectedOverlay = true,
}: VenuesInteractiveMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markersRef = useRef<Marker[]>([])
  const previousMapStyleRef = useRef<VenueMapStyle>('dark')
  const onSelectVenueRef = useRef(onSelectVenue)
  onSelectVenueRef.current = onSelectVenue
  const [mapStyle, setMapStyle] = useState<VenueMapStyle>('dark')
  const [mapStatus, setMapStatus] = useState<MapStatus>('loading')

  const mappableVenues = useMemo(
    () =>
      venues
        .map((venue) => {
          const coords = getEffectiveVenueCoordinates(venue)
          return coords ? { venue, coords } : null
        })
        .filter((item): item is NonNullable<typeof item> => item !== null),
    [venues]
  )

  const selectedItem = useMemo(
    () => mappableVenues.find((item) => item.venue.id === selectedVenueId) ?? null,
    [mappableVenues, selectedVenueId]
  )

  useEffect(() => {
    const container = containerRef.current
    if (!container || mapRef.current) return

    configureVenueMapWorker()
    let map: MapLibreMap
    try {
      map = new MapLibreMap({
        container,
        style: VENUE_MAP_STYLES.dark,
        center: getDefaultCzechMapLngLat(),
        zoom: 7,
        maxZoom: 19,
        attributionControl: { compact: true },
        cooperativeGestures: true,
        locale: VENUE_MAP_LOCALE,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        renderWorldCopies: false,
      })
    } catch {
      setMapStatus('error')
      return
    }

    mapRef.current = map
    map.addControl(new NavigationControl({ showCompass: false }), 'top-left')

    const handleLoad = () => setMapStatus('ready')
    const handleError = () => {
      setMapStatus((current) => (current === 'loading' ? 'error' : current))
    }
    map.on('load', handleLoad)
    map.on('error', handleError)

    const resizeObserver = new ResizeObserver(() => map.resize())
    resizeObserver.observe(container)

    return () => {
      resizeObserver.disconnect()
      map.off('load', handleLoad)
      map.off('error', handleError)
      markersRef.current.forEach((marker) => marker.remove())
      markersRef.current = []
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || previousMapStyleRef.current === mapStyle) return
    previousMapStyleRef.current = mapStyle
    map.setStyle(VENUE_MAP_STYLES[mapStyle])
  }, [mapStyle])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    markersRef.current.forEach((marker) => marker.remove())
    markersRef.current = []

    const bounds = new LngLatBounds()
    let hasBounds = false
    const extendBounds = (latitude: number, longitude: number) => {
      bounds.extend(toMapLngLat(latitude, longitude))
      hasBounds = true
    }

    if (userLocation) {
      const marker = new Marker({ element: createUserMarkerElement() })
        .setLngLat(toMapLngLat(userLocation.latitude, userLocation.longitude))
        .addTo(map)
      markersRef.current.push(marker)
      extendBounds(userLocation.latitude, userLocation.longitude)
    }

    for (const { venue, coords } of mappableVenues) {
      const element = createVenueMarkerElement(
        venue.name,
        venue.id === selectedVenueId,
        coords.isApproximate,
        () => onSelectVenueRef.current(venue.id)
      )
      const marker = new Marker({ element })
        .setLngLat(toMapLngLat(coords.latitude, coords.longitude))
        .addTo(map)
      markersRef.current.push(marker)
      extendBounds(coords.latitude, coords.longitude)
    }

    const duration = getMapAnimationDuration()
    if (selectedItem) {
      map.easeTo({
        center: toMapLngLat(selectedItem.coords.latitude, selectedItem.coords.longitude),
        zoom: Math.max(map.getZoom(), 13),
        duration,
      })
    } else if (mappableVenues.length === 1) {
      const only = mappableVenues[0]
      if (only) {
        map.easeTo({
          center: toMapLngLat(only.coords.latitude, only.coords.longitude),
          zoom: 14,
          duration,
        })
      }
    } else if (hasBounds) {
      map.fitBounds(bounds, {
        padding: { top: 64, bottom: showSelectedOverlay ? 112 : 48, left: 48, right: 48 },
        maxZoom: 14,
        duration,
      })
    } else {
      map.easeTo({ center: getDefaultCzechMapLngLat(), zoom: 7, duration })
    }
  }, [mappableVenues, selectedVenueId, selectedItem, userLocation, showSelectedOverlay])

  const selectedOpenStatus = selectedItem
    ? getVenueOpenStatus(selectedItem.venue.openingHours, selectedItem.venue.timeZone)
    : null
  const selectedDistance = selectedItem ? formatDistanceKm(selectedItem.venue.distanceKm) : null

  return (
    <div
      className={`venue-map relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 ${heightClassName}`}
      role="region"
      aria-label="Interaktivní mapa heren"
      aria-busy={mapStatus === 'loading'}
    >
      <div ref={containerRef} className="h-full w-full" />

      {mapStatus === 'loading' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-950/80" role="status">
          <span className="inline-flex items-center gap-2 text-sm text-slate-300">
            <MapPinIcon className="h-5 w-5 text-amber-400 motion-safe:animate-pulse" aria-hidden="true" />
            Načítání mapy…
          </span>
        </div>
      )}

      {mapStatus === 'error' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/90 p-6 text-center" role="alert">
          <p className="max-w-sm text-sm text-slate-300">
            Mapu se nepodařilo načíst. Zkontrolujte připojení a zkuste stránku načíst znovu.
          </p>
        </div>
      )}

      <div className="pointer-events-none absolute right-3 top-3 z-10 flex gap-1.5">
        <button
          type="button"
          onClick={() => setMapStyle((s) => (s === 'dark' ? 'light' : 'dark'))}
          className="pointer-events-auto rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-xs font-semibold text-slate-200 backdrop-blur hover:border-amber-500/60"
        >
          {mapStyle === 'dark' ? 'Světlá mapa' : 'Tmavá mapa'}
        </button>
      </div>

      {showSelectedOverlay && selectedItem && (
        <div className="absolute bottom-9 left-3 right-3 z-10 rounded-xl border border-slate-700/90 bg-slate-900/95 p-3.5 shadow-2xl backdrop-blur">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate font-bold text-white">{selectedItem.venue.name}</h3>
                {selectedDistance && (
                  <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
                    {selectedDistance}
                  </span>
                )}
                {selectedOpenStatus && selectedOpenStatus.tone !== 'unknown' && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      selectedOpenStatus.tone === 'open'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {selectedOpenStatus.label}
                  </span>
                )}
              </div>
              <p className="mt-1 flex items-center gap-1 text-xs text-slate-300">
                <MapPinIcon className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span className="truncate">
                  {[selectedItem.venue.address, selectedItem.venue.city].filter(Boolean).join(', ')}
                </span>
              </p>
              {selectedItem.coords.isApproximate && (
                <p className="mt-1 text-[11px] text-slate-400">
                  Přibližná poloha podle města (přesný špendlík zatím nebyl nastaven).
                </p>
              )}
            </div>
            <Link
              to="/venues/$venueProfileId"
              params={{ venueProfileId: selectedItem.venue.id }}
              className="shrink-0 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              Otevřít hernu →
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
