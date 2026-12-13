import { useEffect, useId, useState, type FormEvent } from 'react'
import { ApiError } from '../../lib/api'
import { createListing } from '../../lib/bazaar-api'
import { CONDITION_OPTIONS, isListingCondition } from '../../lib/bazaar-format'
import type { Game } from '../../types/api'
import type { BazaarListing, ListingCondition } from '../../types/bazaar'
import { GameSearchSelect } from '../games/GameSearchSelect'
import { XIcon } from '../icons'

interface CreateListingModalProps {
  onClose: () => void
  onCreated: (listing: BazaarListing) => void
}

const inputClass =
  'w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none'
const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-300'

function getSubmitErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return 'Inzerát se nepodařilo přidat. Zkontrolujte připojení a zkuste to znovu.'
  }
  if (error.status === 401) return 'Pro přidání inzerátu se prosím přihlaste.'
  if (error.status === 404) return 'Vybraná desková hra nebyla v katalogu nalezena.'
  if (error.status === 400) return 'Zkontrolujte prosím vyplněné údaje a zkuste to znovu.'
  return 'Inzerát se nepodařilo přidat. Zkuste to prosím znovu.'
}

export function CreateListingModal({ onClose, onCreated }: CreateListingModalProps) {
  const headingId = useId()
  const [selectedGame, setSelectedGame] = useState<Game | null>(null)
  const [title, setTitle] = useState('')
  const [price, setPrice] = useState('')
  const [condition, setCondition] = useState<ListingCondition>('GOOD')
  const [city, setCity] = useState('')
  const [description, setDescription] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isSubmitting, onClose])

  const handleSelectGame = (game: Game) => {
    setSelectedGame(game)
    if (!title.trim()) {
      setTitle(game.title.slice(0, 100))
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage(null)

    const trimmedTitle = title.trim()
    if (trimmedTitle.length < 3 || trimmedTitle.length > 100) {
      setErrorMessage('Název inzerátu musí mít 3 až 100 znaků.')
      return
    }

    const parsedPrice = price.trim() === '' ? NaN : Number(price)
    if (!Number.isInteger(parsedPrice) || parsedPrice < 0 || parsedPrice > 1000000) {
      setErrorMessage('Cena musí být celé číslo od 0 do 1 000 000 Kč.')
      return
    }

    const trimmedCity = city.trim()
    const trimmedDescription = description.trim()
    setIsSubmitting(true)

    try {
      const { listing } = await createListing({
        title: trimmedTitle,
        price: parsedPrice,
        condition,
        city: trimmedCity ? trimmedCity : null,
        description: trimmedDescription ? trimmedDescription : null,
        gameId: selectedGame?.id ?? null,
      })
      onCreated(listing)
    } catch (error: unknown) {
      setErrorMessage(getSubmitErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-2 sm:p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-800 bg-slate-900 p-5 sm:p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 id={headingId} className="text-xl font-extrabold text-white">
              Přidat nový inzerát
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Nabídněte deskovou hru dalším hráčům v bazaru.
            </p>
          </div>
          <button type="button" disabled={isSubmitting} onClick={onClose} aria-label="Zavřít formulář" className="rounded-xl border border-slate-700 p-2 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-50">
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-5 space-y-4">
          {errorMessage && (
            <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
              {errorMessage}
            </p>
          )}

          <GameSearchSelect
            label="Propojit hru z katalogu (volitelné)"
            selectedGame={selectedGame}
            onSelectGame={handleSelectGame}
            onClearGame={() => setSelectedGame(null)}
            disabled={isSubmitting}
          />

          <div>
            <label htmlFor="create-listing-title" className={labelClass}>
              Název inzerátu <span className="text-rose-400">*</span>
            </label>
            <input
              id="create-listing-title"
              type="text"
              required
              minLength={3}
              maxLength={100}
              disabled={isSubmitting}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Např. Osadníci z Katanu + rozšíření"
              className={inputClass}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="create-listing-price" className={labelClass}>
                Cena (Kč) <span className="text-rose-400">*</span>
              </label>
              <input
                id="create-listing-price"
                type="number"
                required
                min={0}
                max={1000000}
                step={1}
                inputMode="numeric"
                disabled={isSubmitting}
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                placeholder="450"
                className={inputClass}
              />
              <p className="mt-1 text-xs text-slate-400">Zadejte 0 pro nabídku zdarma.</p>
            </div>

            <div>
              <label htmlFor="create-listing-condition" className={labelClass}>
                Stav hry
              </label>
              <select
                id="create-listing-condition"
                disabled={isSubmitting}
                value={condition}
                onChange={(event) => {
                  if (isListingCondition(event.target.value)) setCondition(event.target.value)
                }}
                className={inputClass}
              >
                {CONDITION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="create-listing-city" className={labelClass}>
              Město / místo předání (volitelné)
            </label>
            <input
              id="create-listing-city"
              type="text"
              maxLength={80}
              disabled={isSubmitting}
              value={city}
              onChange={(event) => setCity(event.target.value)}
              placeholder="Např. Praha nebo Zásilkovna"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="create-listing-description" className={labelClass}>
              Popis inzerátu (volitelné)
            </label>
            <textarea
              id="create-listing-description"
              rows={3}
              maxLength={2000}
              disabled={isSubmitting}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Doplňte stav komponent, jazykovou verzi nebo možnosti předání…"
              className={`${inputClass} resize-y`}
            />
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-slate-800 pt-4">
            <button type="button" disabled={isSubmitting} onClick={onClose} className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50">
              Zrušit
            </button>
            <button type="submit" disabled={isSubmitting} className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50">
              {isSubmitting ? 'Přidávám…' : 'Vystavit inzerát'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
