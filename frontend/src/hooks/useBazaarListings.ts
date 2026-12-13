import { useEffect, useState } from 'react'
import { fetchListings } from '../lib/bazaar-api'
import type { BazaarFilters, BazaarListing } from '../types/bazaar'

interface BazaarListingsState {
  items: BazaarListing[]
  total: number
  isLoading: boolean
  hasError: boolean
}

export function useBazaarListings(
  filters: BazaarFilters,
  offset: number,
  refreshKey = 0
): BazaarListingsState {
  const [state, setState] = useState<BazaarListingsState>({
    items: [],
    total: 0,
    isLoading: true,
    hasError: false,
  })

  useEffect(() => {
    let isCancelled = false
    setState((previous) => ({ ...previous, isLoading: true, hasError: false }))

    fetchListings(filters, offset)
      .then((data) => {
        if (isCancelled) return
        setState({
          items: data.items,
          total: data.pagination.total,
          isLoading: false,
          hasError: false,
        })
      })
      .catch(() => {
        if (isCancelled) return
        setState((previous) => ({ ...previous, isLoading: false, hasError: true }))
      })

    return () => {
      isCancelled = true
    }
  }, [filters, offset, refreshKey])

  return state
}