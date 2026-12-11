import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { DEFAULT_CZ_MAP_CENTER } from './venue-geo'

export const VENUE_MAP_STYLES = {
  dark: 'https://tiles.openfreemap.org/styles/dark',
  light: 'https://tiles.openfreemap.org/styles/positron',
} as const

export type VenueMapStyle = keyof typeof VENUE_MAP_STYLES

export const VENUE_MAP_LOCALE: Record<string, string> = {
  'AttributionControl.ToggleAttribution': 'Informace o mapových podkladech',
  'Map.Title': 'Interaktivní mapa',
  'Marker.Title': 'Špendlík na mapě',
  'NavigationControl.ZoomIn': 'Přiblížit mapu',
  'NavigationControl.ZoomOut': 'Oddálit mapu',
  'CooperativeGesturesHandler.WindowsHelpText': 'Mapu přiblížíte podržením klávesy Ctrl a posouváním kolečkem myši.',
  'CooperativeGesturesHandler.MacHelpText': 'Mapu přiblížíte podržením klávesy ⌘ a posouváním kolečkem myši.',
  'CooperativeGesturesHandler.MobileHelpText': 'Mapu posunujete dvěma prsty.',
}

let isWorkerConfigured = false

export function configureVenueMapWorker(): void {
  if (isWorkerConfigured) return
  setWorkerUrl(workerUrl)
  isWorkerConfigured = true
}

export function toMapLngLat(latitude: number, longitude: number): [number, number] {
  return [longitude, latitude]
}

export function getDefaultCzechMapLngLat(): [number, number] {
  return toMapLngLat(DEFAULT_CZ_MAP_CENTER[0], DEFAULT_CZ_MAP_CENTER[1])
}

export function getMapAnimationDuration(): number {
  if (typeof window === 'undefined') return 0
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450
}
