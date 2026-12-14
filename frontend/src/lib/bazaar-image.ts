import type { BazaarListing } from '../types/bazaar'

/** Own photo of the listing first, the cover of the linked game as a fallback. */
export function getListingImageUrl(
  listing: Pick<BazaarListing, 'id' | 'hasImage' | 'updatedAt' | 'game'>
): string | null {
  if (listing.hasImage) {
    return `/api/bazaar/${listing.id}/image?v=${encodeURIComponent(listing.updatedAt)}`
  }
  return listing.game?.imageUrl ?? null
}