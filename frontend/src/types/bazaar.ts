export type ListingCondition = 'NEW' | 'LIKE_NEW' | 'GOOD' | 'WORN'
export type ListingStatus = 'ACTIVE' | 'SOLD'

export interface BazaarListing {
  id: string
  title: string
  description: string | null
  price: number
  city: string | null
  condition: ListingCondition
  status: ListingStatus
    hasImage: boolean
  gameId: string | null
  game: {
    id: string
    title: string
    imageUrl: string | null
  } | null
  sellerId: string
  seller: {
    id: string
    username: string
    avatarUrl: string | null
  }
  createdAt: string
  updatedAt: string
}

export interface BazaarListResponse {
  items: BazaarListing[]
  pagination: {
    total: number
    limit: number
    offset: number
  }
}

export interface BazaarFilters {
  search: string
  city: string
  condition: ListingCondition | ''
  minPrice: string
  maxPrice: string
}

export interface CreateBazaarListingPayload {
  title: string
  description?: string | null
  price: number
  city?: string | null
  condition: ListingCondition
  gameId?: string | null
}