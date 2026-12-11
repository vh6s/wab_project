import { useEffect, useRef, useState } from 'react'
import { Map as MapLibreMap, Marker, NavigationControl, type MapMouseEvent } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { api } from '../../lib/api'
import { CZECH_CITY_CENTERS } from '../../lib/venue-geo'
import {
  configureVenueMapWorker,
  getDefaultCzechMapLngLat,
  getMapAnimationDuration,
  toMapLngLat,
  VENUE_MAP_LOCALE,
  VENUE_MAP_STYLES,
} from '../../lib/venue-map'
import type {
  GeocodedLocationResult,
  ReverseGeocodedLocationResult,
} from '../../types/venue'
import { MapPinIcon } from './VenueIcons'

interface VenueLocationPickerProps {
  address: string
  city: string
  latitude: number | null
  longitude: number | null
  onChange: (coords: { latitude: number | null; longitude: number | null }) => void
  onLocationResolved?: (location: { city?: string; address?: string }) => void
}

type MapStatus = 'loading' | 'ready' | 'error'

function createPickerMarkerElement(): HTMLDivElement {
  const element = document.createElement('div')
  element.className = 'flex h-8 w-8 cursor-grab items-center justify-center rounded-full border-[3px] border-amber-100 bg-amber-500 text-slate-950 shadow-xl active:cursor-grabbing'
  element.title = 'Přetažením upravíte polohu herny'
  element.setAttribute('aria-hidden', 'true')

  const dot = document.createElement('span')
  dot.className = 'h-3 w-3 rounded-full bg-current'
  element.append(dot)
  return element
}

export function VenueLocationPicker({
  address,
  city,
  latitude,
  longitude,
  onChange,
  onLocationResolved,
}: VenueLocationPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markerRef = useRef<Marker | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onLocationResolvedRef = useRef(onLocationResolved)
  onLocationResolvedRef.current = onLocationResolved
  const reverseRequestIdRef = useRef(0)

  const [isSearching, setIsSearching] = useState(false)
  const [results, setResults] = useState<GeocodedLocationResult[]>([])
  const [lookupMessage, setLookupMessage] = useState<string | null>(null)
  const [mapStatus, setMapStatus] = useState<MapStatus>('loading')

  const resolveAddressForPoint = async (nextLat: number, nextLng: number) => {
    const requestId = ++reverseRequestIdRef.current
    setLookupMessage('Zjišťuji adresu vybraného místa…')
    try {
      const response = await api.get<{ location: ReverseGeocodedLocationResult | null }>(
        '/venues/reverse-geocode',
        { lat: nextLat, lng: nextLng }
      )
      if (requestId !== reverseRequestIdRef.current) return
      const loc = response.location
      if (!loc) {
        setLookupMessage('Poloha byla vybrána na mapě. Adresu prosím případně doplňte ručně.')
        return
      }
      onLocationResolvedRef.current?.({
        city: loc.city || undefined,
        address: loc.address || undefined,
      })
      const summary = [loc.address, loc.city].filter(Boolean).join(', ') || loc.label
      setLookupMessage(`Adresa doplněna z mapy: ${summary}`)
    } catch {
      if (requestId === reverseRequestIdRef.current) {
        setLookupMessage('Poloha byla vybrána na mapě. Adresu prosím případně doplňte ručně.')
      }
    }
  }

  const resolveAddressRef = useRef(resolveAddressForPoint)
  resolveAddressRef.current = resolveAddressForPoint

  useEffect(() => {
    const container = containerRef.current
    if (!container || mapRef.current) return

    configureVenueMapWorker()
    const hasInitialLocation = typeof latitude === 'number' && typeof longitude === 'number'
    const initialCenter =
      typeof latitude === 'number' && typeof longitude === 'number'
        ? toMapLngLat(latitude, longitude)
        : getDefaultCzechMapLngLat()
    let map: MapLibreMap
    try {
      map = new MapLibreMap({
        container,
        style: VENUE_MAP_STYLES.dark,
        center: initialCenter,
        zoom: hasInitialLocation ? 15 : 7,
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

    const handleMapClick = (event: MapMouseEvent) => {
      const nextLat = Math.round(event.lngLat.lat * 1_000_000) / 1_000_000
      const nextLng = Math.round(event.lngLat.lng * 1_000_000) / 1_000_000
      onChangeRef.current({ latitude: nextLat, longitude: nextLng })
      void resolveAddressRef.current(nextLat, nextLng)
    }
    const handleLoad = () => setMapStatus('ready')
    const handleError = () => {
      setMapStatus((current) => (current === 'loading' ? 'error' : current))
    }
    map.on('click', handleMapClick)
    map.on('load', handleLoad)
    map.on('error', handleError)

    const resizeObserver = new ResizeObserver(() => map.resize())
    resizeObserver.observe(container)

    return () => {
      resizeObserver.disconnect()
      map.off('click', handleMapClick)
      map.off('load', handleLoad)
      map.off('error', handleError)
      markerRef.current?.remove()
      markerRef.current = null
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (typeof latitude === 'number' && typeof longitude === 'number') {
      if (!markerRef.current) {
        const marker = new Marker({ element: createPickerMarkerElement(), draggable: true })
          .setLngLat(toMapLngLat(latitude, longitude))
          .addTo(map)
        marker.on('dragend', () => {
          const position = marker.getLngLat()
          const nextLat = Math.round(position.lat * 1_000_000) / 1_000_000
          const nextLng = Math.round(position.lng * 1_000_000) / 1_000_000
          onChangeRef.current({ latitude: nextLat, longitude: nextLng })
          void resolveAddressRef.current(nextLat, nextLng)
        })
        markerRef.current = marker
      } else {
        markerRef.current.setLngLat(toMapLngLat(latitude, longitude))
      }
      map.easeTo({
        center: toMapLngLat(latitude, longitude),
        zoom: Math.max(map.getZoom(), 14),
        duration: getMapAnimationDuration(),
      })
    } else if (markerRef.current) {
      markerRef.current.remove()
      markerRef.current = null
    }
  }, [latitude, longitude])

  const findFromAddress = async () => {
    const query = [address.trim(), city.trim()].filter(Boolean).join(', ')
    if (query.length < 2) {
      setLookupMessage('Nejprve vyplňte město nebo adresu herny.')
      return
    }
    setLookupMessage(null)
    setIsSearching(true)
    setResults([])
    try {
      const response = await api.get<{ results: GeocodedLocationResult[] }>('/venues/geocode', {
        q: query,
      })
      if (response.results.length === 0) {
        setLookupMessage('Adresu se nepodařilo najít. Klikněte přímo do mapy a umístěte špendlík ručně.')
      } else if (response.results.length === 1) {
        const first = response.results[0]!
        onChange({ latitude: first.latitude, longitude: first.longitude })
        setLookupMessage(`Poloha nastavena: ${first.label}`)
      } else {
        setResults(response.results)
      }
    } catch {
      setLookupMessage('Vyhledání polohy se nepodařilo. Můžete kliknout přímo do mapy.')
    } finally {
      setIsSearching(false)
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <MapPinIcon className="h-5 w-5 text-amber-400" />
            Poloha herny na mapě
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Vyhledejte polohu podle adresy nebo klikněte přímo do mapy a přetáhněte špendlík.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isSearching}
            onClick={() => void findFromAddress()}
            className="rounded-xl bg-amber-500/15 border border-amber-500/40 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 disabled:opacity-50"
          >
            {isSearching ? 'Hledám polohu…' : 'Najít podle adresy'}
          </button>
          {typeof latitude === 'number' && (
            <button
              type="button"
              onClick={() => {
                onChange({ latitude: null, longitude: null })
                setLookupMessage(null)
              }}
              className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:text-white"
            >
              Smazat špendlík
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-slate-400 mr-1">Rychlý přesun:</span>
        {CZECH_CITY_CENTERS.slice(0, 6).map((item) => (
          <button
            key={item.city}
            type="button"
            onClick={() => mapRef.current?.easeTo({
              center: toMapLngLat(item.latitude, item.longitude),
              zoom: 13,
              duration: getMapAnimationDuration(),
            })}
            className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-xs text-slate-300 hover:border-amber-500/50 hover:text-amber-300"
          >
            {item.city}
          </button>
        ))}
      </div>

      {results.length > 1 && (
        <ul className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950 p-3">
          <li className="text-xs font-semibold text-slate-300">Vyberte nalezenou adresu:</li>
          {results.map((item) => (
            <li key={`${item.latitude}-${item.longitude}-${item.label}`}>
              <button
                type="button"
                onClick={() => {
                  onChange({ latitude: item.latitude, longitude: item.longitude })
                  setResults([])
                  setLookupMessage(`Poloha nastavena: ${item.label}`)
                }}
                className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-200 hover:bg-slate-900 hover:text-amber-300"
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}

      {lookupMessage && <p className="text-xs text-amber-300" role="status">{lookupMessage}</p>}

      <div
        className="venue-map relative h-72 w-full overflow-hidden rounded-xl border border-slate-800 sm:h-80"
        role="region"
        aria-label="Výběr polohy herny na mapě"
        aria-busy={mapStatus === 'loading'}
      >
        <div ref={containerRef} className="h-full w-full" />
        {mapStatus === 'loading' && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-950/80" role="status">
            <span className="text-sm text-slate-300">Načítání mapy…</span>
          </div>
        )}
        {mapStatus === 'error' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/90 p-6 text-center" role="alert">
            <p className="max-w-sm text-sm text-slate-300">
              Mapu se nepodařilo načíst. Zkontrolujte připojení a zkuste stránku načíst znovu.
            </p>
          </div>
        )}
      </div>

      <p className="text-xs text-slate-400">
        {typeof latitude === 'number' && typeof longitude === 'number'
          ? 'Špendlík je přesně umístěný na mapě. Nezapomeňte změny profilu uložit.'
          : 'Špendlík zatím není umístěný – návštěvníci hernu uvidí alespoň přibližně podle města.'}
      </p>
    </section>
  )
}
