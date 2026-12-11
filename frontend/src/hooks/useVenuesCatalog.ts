import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiError, api } from '../lib/api'
import type { VenueProfile, VenueProfilesListResponse } from '../types/venue'

export type VenuesViewMode = 'combined' | 'list' | 'map'

export function useVenuesCatalog() {
  const [venueProfiles, setVenueProfiles] = useState<VenueProfile[]>([])
  const [cities, setCities] = useState<string[]>([])
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [selectedCity, setSelectedCity] = useState('')
  const [hasTablesOnly, setHasTablesOnly] = useState(false)
  const [hasRentalsOnly, setHasRentalsOnly] = useState(false)
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null)
  const [radiusKm, setRadiusKm] = useState(25)
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<VenuesViewMode>('combined')
  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(null)
  const [offset, setOffset] = useState(0)
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const pageLimit = viewMode === 'map' ? 60 : 12

  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    setErrorMessage(null)

    api
      .get<VenueProfilesListResponse>('/venues', {
        search: search || undefined,
        city: selectedCity || undefined,
        hasTables: hasTablesOnly ? 'true' : undefined,
        hasRentals: hasRentalsOnly ? 'true' : undefined,
        lat: userLocation?.latitude,
        lng: userLocation?.longitude,
        radiusKm: userLocation ? radiusKm : undefined,
        limit: pageLimit,
        offset: viewMode === 'map' ? 0 : offset,
      })
      .then((response) => {
        if (isCancelled) return
        setVenueProfiles(response.venueProfiles)
        if (response.cities) setCities(response.cities)
        setTotal(response.pagination.total)
        setSelectedVenueId((current) => {
          if (current && response.venueProfiles.some((v) => v.id === current)) return current
          return null
        })
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setErrorMessage(
            error instanceof ApiError
              ? error.message
              : 'Herny se nepodařilo načíst. Zkontrolujte připojení a zkuste to znovu.'
          )
        }
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [
    search,
    selectedCity,
    hasTablesOnly,
    hasRentalsOnly,
    userLocation,
    radiusKm,
    pageLimit,
    viewMode,
    offset,
  ])

  const handleSearch = useCallback(
    (event: FormEvent) => {
      event.preventDefault()
      setOffset(0)
      setSearch(searchInput.trim())
    },
    [searchInput]
  )

  const toggleNearMe = useCallback(() => {
    if (userLocation) {
      setUserLocation(null)
      setGeoError(null)
      setOffset(0)
      return
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Váš prohlížeč bohužel nepodporuje určení polohy.')
      return
    }
    setGeoError(null)
    setGeoLoading(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeoLoading(false)
        setOffset(0)
        setUserLocation({
          latitude: Math.round(position.coords.latitude * 10000) / 10000,
          longitude: Math.round(position.coords.longitude * 10000) / 10000,
        })
      },
      () => {
        setGeoLoading(false)
        setGeoError('Nepodařilo se zjistit vaši polohu. Povolte přístup k poloze nebo vyberte město.')
      },
      { enableHighAccuracy: false, timeout: 7000 }
    )
  }, [userLocation])

  const resetAllFilters = useCallback(() => {
    setSearchInput('')
    setSearch('')
    setSelectedCity('')
    setHasTablesOnly(false)
    setHasRentalsOnly(false)
    setUserLocation(null)
    setGeoError(null)
    setOffset(0)
  }, [])

  const focusVenueOnMap = useCallback((venueId: string) => {
    setSelectedVenueId(venueId)
    setViewMode('map')
  }, [])

  return {
    venueProfiles,
    cities,
    searchInput,
    setSearchInput,
    search,
    selectedCity,
    setSelectedCity: (city: string) => {
      setOffset(0)
      setSelectedCity(city)
    },
    hasTablesOnly,
    toggleHasTablesOnly: () => {
      setOffset(0)
      setHasTablesOnly((prev) => !prev)
    },
    hasRentalsOnly,
    toggleHasRentalsOnly: () => {
      setOffset(0)
      setHasRentalsOnly((prev) => !prev)
    },
    userLocation,
    radiusKm,
    setRadiusKm: (value: number) => {
      setOffset(0)
      setRadiusKm(value)
    },
    geoLoading,
    geoError,
    toggleNearMe,
    viewMode,
    setViewMode,
    selectedVenueId,
    setSelectedVenueId,
    focusVenueOnMap,
    offset,
    setOffset,
    total,
    pageLimit,
    isLoading,
    errorMessage,
    handleSearch,
    resetAllFilters,
  }
}
