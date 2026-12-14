import { useEffect, useId, useState, type FormEvent } from 'react'
import { createListing } from '../../lib/bazaar-api'
import { getListingImageUrl } from '../../lib/bazaar-image'
import { getSaveErrorMessage, parseListingForm, type ParsedListingFields } from '../../lib/bazaar-form'
import { CONDITION_OPTIONS, isListingCondition } from '../../lib/bazaar-format'
import {
  deleteListingImage,
  updateListing,
  uploadListingImage,
} from '../../lib/bazaar-listing-api'
import type { Game } from '../../types/api'
import type { BazaarListing, ListingCondition } from '../../types/bazaar'
import { XIcon } from '../icons'
import { ListingGameField, type GameAction } from './ListingGameField'
import { ListingPhotoField, type PhotoChange } from './ListingPhotoField'

interface ListingFormModalProps {
  /** Listing to edit, or null when a new listing is created. */
  listing: BazaarListing | null
  onClose: () => void
  onSaved: (listing: BazaarListing) => void
}

const inputClass =
  'w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none'
const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-300'
const PHOTO_ERROR =
  'Inzerát byl uložen, ale fotografii se nepodařilo nahrát. Zkuste to znovu, nebo okno zavřete a fotografii přidejte později.'

function resolveGameId(
  action: GameAction,
  selectedGame: Game | null,
  hasCurrentGame: boolean
): string | null | undefined {
  if (action === 'remove') return null
  if (action === 'replace' && selectedGame) return selectedGame.id
  if (action === 'replace' && !hasCurrentGame) return null
  return undefined
}

function buildUpdatePayload(fields: ParsedListingFields, gameId: string | null | undefined) {
  return { ...fields, ...(gameId !== undefined ? { gameId } : {}) }
}

export function ListingFormModal({ listing, onClose, onSaved }: ListingFormModalProps) {
  const headingId = useId()
  const isEdit = listing !== null
  const currentGame = listing?.game ?? null

  const [title, setTitle] = useState(listing?.title ?? '')
  const [price, setPrice] = useState(listing ? String(listing.price) : '')
  const [condition, setCondition] = useState<ListingCondition>(listing?.condition ?? 'GOOD')
  const [city, setCity] = useState(listing?.city ?? '')
  const [description, setDescription] = useState(listing?.description ?? '')
  const [selectedGame, setSelectedGame] = useState<Game | null>(null)
  const [gameAction, setGameAction] = useState<GameAction>(currentGame ? 'keep' : 'replace')
  const [photo, setPhoto] = useState<PhotoChange>({ kind: 'keep' })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [savedListing, setSavedListing] = useState<BazaarListing | null>(null)

  function closeModal() {
    if (savedListing) onSaved(savedListing)
    else onClose()
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSubmitting) closeModal()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  })

  function handleSelectGame(game: Game | null) {
    setSelectedGame(game)
    if (game) {
      setGameAction('replace')
      if (!title.trim()) setTitle(game.title.slice(0, 100))
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)

    const parsed = parseListingForm({ title, price, condition, city, description })
    if (!parsed.ok) {
      setErrorMessage(parsed.error)
      return
    }

    const gameId = resolveGameId(gameAction, selectedGame, currentGame !== null)
    let saved: BazaarListing | null = savedListing
    setIsSubmitting(true)

    try {
      if (!saved) {
        saved = listing
          ? await updateListing(listing.id, buildUpdatePayload(parsed.fields, gameId))
          : (await createListing({ ...parsed.fields, gameId: gameId ?? null })).listing
        setSavedListing(saved)
      }

      if (photo.kind === 'new') {
        saved = await uploadListingImage(saved.id, photo.dataUrl)
      } else if (photo.kind === 'remove' && saved.hasImage) {
        saved = await deleteListingImage(saved.id)
      }

      onSaved(saved)
    } catch (error: unknown) {
      setErrorMessage(saved ? PHOTO_ERROR : getSaveErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  let submitLabel = isEdit ? 'Uložit změny' : 'Vystavit inzerát'
  if (isSubmitting) submitLabel = 'Ukládám…'
  else if (savedListing) submitLabel = 'Zkusit nahrát fotografii znovu'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-2 sm:p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) closeModal()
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
              {isEdit ? 'Upravit inzerát' : 'Přidat nový inzerát'}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {isEdit
                ? 'Změňte údaje, fotografii nebo propojenou hru.'
                : 'Nabídněte deskovou hru dalším hráčům v bazaru.'}
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={closeModal}
            aria-label="Zavřít formulář"
            className="rounded-xl border border-slate-700 p-2 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-50"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-5 space-y-4">
          {errorMessage && (
            <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
              {errorMessage}
            </p>
          )}

          <ListingGameField
            currentGame={currentGame}
            action={gameAction}
            onActionChange={setGameAction}
            selectedGame={selectedGame}
            onSelectGame={handleSelectGame}
            disabled={isSubmitting}
          />

          <ListingPhotoField
            currentPhotoUrl={listing?.hasImage ? getListingImageUrl(listing) : null}
            change={photo}
            onChange={setPhoto}
            disabled={isSubmitting}
          />

          <div>
            <label htmlFor="listing-title" className={labelClass}>
              Název inzerátu <span className="text-rose-400">*</span>
            </label>
            <input
              id="listing-title"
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
              <label htmlFor="listing-price" className={labelClass}>
                Cena (Kč) <span className="text-rose-400">*</span>
              </label>
              <input
                id="listing-price"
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
              <label htmlFor="listing-condition" className={labelClass}>
                Stav hry
              </label>
              <select
                id="listing-condition"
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
            <label htmlFor="listing-city" className={labelClass}>
              Město / místo předání (volitelné)
            </label>
            <input
              id="listing-city"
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
            <label htmlFor="listing-description" className={labelClass}>
              Popis inzerátu (volitelné)
            </label>
            <textarea
              id="listing-description"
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
            <button
              type="button"
              disabled={isSubmitting}
              onClick={closeModal}
              className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
            >
              {savedListing ? 'Zavřít' : 'Zrušit'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}