import { useState, type FormEvent } from 'react'
import {
  CONDITION_OPTIONS,
  EMPTY_BAZAAR_FILTERS,
  isListingCondition,
} from '../../lib/bazaar-format'
import type { BazaarFilters } from '../../types/bazaar'

interface ListingFiltersProps {
  filters: BazaarFilters
  onApply: (filters: BazaarFilters) => void
}

const fieldClass =
  'w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500'
const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400'

export function ListingFilters({ filters, onApply }: ListingFiltersProps) {
  const [draft, setDraft] = useState<BazaarFilters>(filters)

  function updateField<K extends keyof BazaarFilters>(key: K, value: BazaarFilters[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onApply(draft)
  }

  function handleReset() {
    setDraft(EMPTY_BAZAAR_FILTERS)
    onApply(EMPTY_BAZAAR_FILTERS)
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Filtry inzerátů"
      className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label htmlFor="bazaar-search" className={labelClass}>
            Hledat
          </label>
          <input
            id="bazaar-search"
            type="search"
            value={draft.search}
            onChange={(event) => updateField('search', event.target.value)}
            placeholder="Název hry nebo inzerátu"
            className={fieldClass}
          />
        </div>

        <div>
          <label htmlFor="bazaar-city" className={labelClass}>
            Město
          </label>
          <input
            id="bazaar-city"
            type="text"
            value={draft.city}
            onChange={(event) => updateField('city', event.target.value)}
            placeholder="Například Brno"
            className={fieldClass}
          />
        </div>

        <div>
          <label htmlFor="bazaar-condition" className={labelClass}>
            Stav
          </label>
          <select
            id="bazaar-condition"
            value={draft.condition}
            onChange={(event) =>
              updateField('condition', isListingCondition(event.target.value) ? event.target.value : '')
            }
            className={fieldClass}
          >
            <option value="">Všechny stavy</option>
            {CONDITION_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bazaar-min-price" className={labelClass}>
            Cena od (Kč)
          </label>
          <input
            id="bazaar-min-price"
            type="number"
            min={0}
            inputMode="numeric"
            value={draft.minPrice}
            onChange={(event) => updateField('minPrice', event.target.value)}
            className={fieldClass}
          />
        </div>

        <div>
          <label htmlFor="bazaar-max-price" className={labelClass}>
            Cena do (Kč)
          </label>
          <input
            id="bazaar-max-price"
            type="number"
            min={0}
            inputMode="numeric"
            value={draft.maxPrice}
            onChange={(event) => updateField('maxPrice', event.target.value)}
            className={fieldClass}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="submit"
          className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 transition-colors"
        >
          Použít filtry
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
        >
          Zrušit filtry
        </button>
      </div>
    </form>
  )
}