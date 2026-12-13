import { api } from './api'
import type {
  BazaarFilters,
  BazaarListing,
  BazaarListResponse,
  CreateBazaarListingPayload,
} from '../types/bazaar'

export const BAZAAR_PAGE_SIZE = 12

export function fetchListings(filters: BazaarFilters, offset: number): Promise<BazaarListResponse> {
  return api.get<BazaarListResponse>('/bazaar', {
    search: filters.search,
    city: filters.city,
    condition: filters.condition,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    limit: BAZAAR_PAGE_SIZE,
    offset,
  })
}

export function createListing(
  payload: CreateBazaarListingPayload
): Promise<{ listing: BazaarListing }> {
  return api.post<{ listing: BazaarListing }>('/bazaar', payload)
}