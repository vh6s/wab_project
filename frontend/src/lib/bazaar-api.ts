import { api } from './api'
import type {
  BazaarFilters,
  BazaarListResponse,
  BazaarListing,
  CreateBazaarListingPayload,
  ListingStatus,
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

export async function fetchListing(listingId: string): Promise<BazaarListing> {
  const data = await api.get<{ listing: BazaarListing }>(`/bazaar/${listingId}`)
  return data.listing
}

export function createListing(
  payload: CreateBazaarListingPayload
): Promise<{ listing: BazaarListing }> {
  return api.post<{ listing: BazaarListing }>('/bazaar', payload)
}

export async function setListingStatus(
  listingId: string,
  status: ListingStatus
): Promise<BazaarListing> {
  const data = await api.patch<{ listing: BazaarListing }>(`/bazaar/${listingId}`, { status })
  return data.listing
}

export async function deleteListing(listingId: string): Promise<void> {
  await api.delete<unknown>(`/bazaar/${listingId}`)
}