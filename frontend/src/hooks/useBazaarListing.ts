import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../lib/api'
import { fetchListing } from '../lib/bazaar-api'
import type { BazaarListing } from '../types/bazaar'

type ListingLoadState = 'loading' | 'ready' | 'notFound' | 'error'

interface UseBazaarListingResult {
  listing: BazaarListing | null
  loadState: ListingLoadState
  refresh: () => void
}

export function useBazaarListing(listingId: string): UseBazaarListingResult {
  const [listing, setListing] = useState<BazaarListing | null>(null)
  const [loadState, setLoadState] = useState<ListingLoadState>('loading')
  const [reloadCounter, setReloadCounter] = useState(0)

  useEffect(() => {
    let isCancelled = false

    fetchListing(listingId)
      .then((data) => {
        if (isCancelled) return
        setListing(data)
        setLoadState('ready')
      })
      .catch((error: unknown) => {
        if (isCancelled) return
        setListing(null)
        setLoadState(error instanceof ApiError && error.status === 404 ? 'notFound' : 'error')
      })

    return () => {
      isCancelled = true
    }
  }, [listingId, reloadCounter])

  const refresh = useCallback(() => setReloadCounter((counter) => counter + 1), [])

  return { listing, loadState, refresh }
}