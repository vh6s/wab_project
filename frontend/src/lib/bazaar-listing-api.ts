import { api } from './api'
import type { BazaarListing, ListingCondition } from '../types/bazaar'

export interface UpdateListingPayload {
  title?: string
  description?: string | null
  price?: number
  city?: string | null
  condition?: ListingCondition
  gameId?: string | null
}

export async function updateListing(
  listingId: string,
  payload: UpdateListingPayload
): Promise<BazaarListing> {
  const data = await api.patch<{ listing: BazaarListing }>(`/bazaar/${listingId}`, payload)
  return data.listing
}

export async function uploadListingImage(
  listingId: string,
  imageData: string
): Promise<BazaarListing> {
  const data = await api.put<{ listing: BazaarListing }>(`/bazaar/${listingId}/image`, { imageData })
  return data.listing
}

export async function deleteListingImage(listingId: string): Promise<BazaarListing> {
  const data = await api.delete<{ listing: BazaarListing }>(`/bazaar/${listingId}/image`)
  return data.listing
}