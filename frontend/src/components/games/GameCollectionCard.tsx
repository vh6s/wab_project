import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { UserGameCollectionStatus } from '../../types/api'

interface GameCollectionCardProps {
  isAuthenticated: boolean
  collectionStatus: UserGameCollectionStatus | null
  updatingCollection: boolean
  onToggleCollection: (field: 'isOwned' | 'isFavorite' | 'inWishlist') => void
  onRatingChange: (rating: number) => void
  onSaveNotes: (notes: string | null) => Promise<void>
}

export function GameCollectionCard({
  isAuthenticated,
  collectionStatus,
  updatingCollection,
  onToggleCollection,
  onRatingChange,
  onSaveNotes,
}: GameCollectionCardProps) {
  const [showNotes, setShowNotes] = useState(false)
  const [notesInput, setNotesInput] = useState(collectionStatus?.notes || '')

  const handleSave = async () => {
    await onSaveNotes(notesInput.trim() || null)
    setShowNotes(false)
  }

  return (
    <section aria-labelledby="collection-heading" className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 id="collection-heading" className="text-base font-bold text-white">
          Moje sbírka a hodnocení
        </h2>
        {updatingCollection && (
          <span className="text-xs font-medium text-amber-400">Ukládání...</span>
        )}
      </div>

      {!isAuthenticated ? (
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-3">
          <p className="text-sm text-slate-300">
            Přihlaste se, abyste si mohli hru uložit do vlastněných, oblíbených nebo ohodnotit.
          </p>
          <Link
            to="/login"
            className="inline-block rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            Přihlásit se
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              aria-pressed={Boolean(collectionStatus?.isOwned)}
              onClick={() => onToggleCollection('isOwned')}
              disabled={updatingCollection}
              className={`rounded-xl border py-2.5 px-3 text-sm font-semibold transition-colors ${
                collectionStatus?.isOwned
                  ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              Vlastním
            </button>

            <button
              type="button"
              aria-pressed={Boolean(collectionStatus?.isFavorite)}
              onClick={() => onToggleCollection('isFavorite')}
              disabled={updatingCollection}
              className={`rounded-xl border py-2.5 px-3 text-sm font-semibold transition-colors ${
                collectionStatus?.isFavorite
                  ? 'border-rose-500 bg-rose-500/20 text-rose-200'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              Oblíbená
            </button>

            <button
              type="button"
              aria-pressed={Boolean(collectionStatus?.inWishlist)}
              onClick={() => onToggleCollection('inWishlist')}
              disabled={updatingCollection}
              className={`rounded-xl border py-2.5 px-3 text-sm font-semibold transition-colors ${
                collectionStatus?.inWishlist
                  ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              Chci hrát
            </button>
          </div>

          {/* Personal Rating (1-10) */}
          <div className="border-t border-slate-800 pt-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-300">Moje hodnocení:</span>
              <span className="font-bold text-amber-400">
                {collectionStatus?.rating ? `${collectionStatus.rating} / 10` : 'Nehodnoceno'}
              </span>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5" role="group" aria-label="Hodnocení hry od 1 do 10">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  aria-label={`Hodnotit ${num} z 10`}
                  aria-pressed={collectionStatus?.rating === num}
                  onClick={() => onRatingChange(num)}
                  className={`h-9 rounded-lg text-sm font-bold transition-colors ${
                    collectionStatus?.rating && collectionStatus.rating >= num
                      ? 'bg-amber-500 text-slate-950'
                      : 'border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div className="border-t border-slate-800 pt-4 space-y-2">
            {!showNotes ? (
              <div>
                {collectionStatus?.notes && (
                  <p className="mb-2 text-sm text-slate-200 bg-slate-950 p-3 rounded-xl border border-slate-800">
                    {collectionStatus.notes}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setNotesInput(collectionStatus?.notes || '')
                    setShowNotes(true)
                  }}
                  className="text-sm font-medium text-amber-400 hover:underline"
                >
                  {collectionStatus?.notes ? 'Upravit osobní poznámku' : '+ Přidat osobní poznámku'}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <label htmlFor="game-personal-notes" className="block text-sm font-medium text-slate-200">
                  Osobní poznámka ke hře
                </label>
                <textarea
                  id="game-personal-notes"
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Např. obalené karty, obsahuje rozšíření..."
                  rows={3}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNotes(false)}
                    className="rounded-lg px-3 py-1.5 text-sm text-slate-300 hover:text-white"
                  >
                    Zrušit
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    className="rounded-lg bg-amber-500 px-4 py-1.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
                  >
                    Uložit poznámku
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

