import { ApiError } from './api'
import type { ListingCondition } from '../types/bazaar'

export interface ListingFormValues {
  title: string
  price: string
  condition: ListingCondition
  city: string
  description: string
}

export interface ParsedListingFields {
  title: string
  price: number
  condition: ListingCondition
  city: string | null
  description: string | null
}

export type ParsedListingForm =
  | { ok: true; fields: ParsedListingFields }
  | { ok: false; error: string }

export function parseListingForm(values: ListingFormValues): ParsedListingForm {
  const title = values.title.trim()
  if (title.length < 3 || title.length > 100) {
    return { ok: false, error: 'Název inzerátu musí mít 3 až 100 znaků.' }
  }

  const price = values.price.trim() === '' ? Number.NaN : Number(values.price)
  if (!Number.isInteger(price) || price < 0 || price > 1000000) {
    return { ok: false, error: 'Cena musí být celé číslo od 0 do 1 000 000 Kč.' }
  }

  const city = values.city.trim()
  const description = values.description.trim()
  return {
    ok: true,
    fields: {
      title,
      price,
      condition: values.condition,
      city: city ? city : null,
      description: description ? description : null,
    },
  }
}

export function getSaveErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return 'Inzerát se nepodařilo uložit. Zkontrolujte připojení a zkuste to znovu.'
  }
  if (error.status === 401) return 'Pro uložení inzerátu se prosím přihlaste.'
  if (error.status === 403) return 'Tento inzerát nemůžete upravovat.'
  if (error.status === 404) return 'Vybraná desková hra nebo inzerát nebyl nalezen.'
  if (error.status === 400) return 'Zkontrolujte prosím vyplněné údaje a zkuste to znovu.'
  return 'Inzerát se nepodařilo uložit. Zkuste to prosím znovu.'
}