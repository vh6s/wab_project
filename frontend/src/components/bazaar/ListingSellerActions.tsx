import { useState } from 'react'
import { deleteListing, setListingStatus } from '../../lib/bazaar-api'
import type { BazaarListing } from '../../types/bazaar'
import { CheckCircleIcon, PencilIcon, TrashIcon, UndoIcon } from './bazaar-icons'

interface ListingSellerActionsProps {
  listing: BazaarListing
  onEdit: () => void
  onChanged: () => void
  onDeleted: () => void
}

const iconButtonClass =
  'flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 transition-colors hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50'
const textButtonClass =
  'rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors disabled:cursor-not-allowed disabled:opacity-50'

export function ListingSellerActions({ listing, onEdit, onChanged, onDeleted }: ListingSellerActionsProps) {
  const [isBusy, setIsBusy] = useState(false)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const [hasError, setHasError] = useState(false)
  const isSold = listing.status === 'SOLD'
  const soldLabel = isSold ? 'Znovu nabízet' : 'Označit jako prodané'

  async function runAction(action: () => Promise<void>) {
    setIsBusy(true)
    setHasError(false)
    try {
      await action()
    } catch {
      setHasError(true)
    } finally {
      setIsBusy(false)
    }
  }

  function handleToggleSold() {
    void runAction(async () => {
      await setListingStatus(listing.id, isSold ? 'ACTIVE' : 'SOLD')
      onChanged()
    })
  }

  function handleDelete() {
    void runAction(async () => {
      await deleteListing(listing.id)
      onDeleted()
    })
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-2">
      {isConfirmingDelete ? (
        <div
          role="group"
          aria-label="Potvrzení smazání inzerátu"
          className="flex flex-wrap items-center justify-end gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2"
        >
          <span className="px-1 text-xs font-semibold text-rose-200">Opravdu smazat?</span>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isBusy}
            className="rounded-xl bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-400 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isBusy ? 'Mažu...' : 'Ano, smazat'}
          </button>
          <button
            type="button"
            onClick={() => setIsConfirmingDelete(false)}
            disabled={isBusy}
            className={textButtonClass}
          >
            Zrušit
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onEdit}
            disabled={isBusy}
            aria-label="Upravit inzerát"
            title="Upravit inzerát"
            className={iconButtonClass}
          >
            <PencilIcon className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={handleToggleSold}
            disabled={isBusy}
            aria-label={soldLabel}
            title={soldLabel}
            className={iconButtonClass}
          >
            {isSold ? <UndoIcon className="h-5 w-5" /> : <CheckCircleIcon className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={() => setIsConfirmingDelete(true)}
            disabled={isBusy}
            aria-label="Smazat inzerát"
            title="Smazat inzerát"
            className={`${iconButtonClass} text-rose-300 hover:text-rose-200`}
          >
            <TrashIcon className="h-5 w-5" />
          </button>
        </div>
      )}

      {hasError && (
        <p role="alert" className="text-xs text-rose-300">
          Změnu se nepodařilo uložit. Zkuste to prosím znovu.
        </p>
      )}
    </div>
  )
}