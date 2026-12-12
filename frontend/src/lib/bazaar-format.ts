import type { BazaarFilters, ListingCondition } from '../types/bazaar'

export const CONDITION_OPTIONS: Array<{ value: ListingCondition; label: string }> = [
  { value: 'NEW', label: 'Nová' },
  { value: 'LIKE_NEW', label: 'Jako nová' },
  { value: 'GOOD', label: 'Dobrý stav' },
  { value: 'WORN', label: 'Opotřebovaná' },
]

export const EMPTY_BAZAAR_FILTERS: BazaarFilters = {
  search: '',
  city: '',
  condition: '',
  minPrice: '',
  maxPrice: '',
}

const priceFormatter = new Intl.NumberFormat('cs-CZ')

export function isListingCondition(value: string): value is ListingCondition {
  return CONDITION_OPTIONS.some((option) => option.value === value)
}

export function getConditionLabel(condition: ListingCondition): string {
  return CONDITION_OPTIONS.find((option) => option.value === condition)?.label ?? condition
}

export function formatPrice(price: number): string {
  return price === 0 ? 'Zdarma' : `${priceFormatter.format(price)} Kč`
}

export function formatDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString('cs-CZ')
}