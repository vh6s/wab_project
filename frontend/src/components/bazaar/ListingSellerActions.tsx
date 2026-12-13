import { useState } from 'react'
import { deleteListing, setListingStatus } from '../../lib/bazaar-api'
import type { BazaarListing } from '../../types/bazaar'

interface ListingSellerActionsProps {
  listing: BazaarListing
  onChanged: () => void
  onDeleted: () => void
}

const buttonClass =
  'rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors disabled:cursor-not-allowed disabled:opacity-50'

export function ListingSellerActions({ listing, onChanged, onDeleted }: ListingSellerActionsProps) {
  const [isBusy, setIsBusy] = useState(false)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const [hasError, setHasError] = useState(false)
  const isSold = listing.status === 'SOLD'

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
    <section
      aria-label="Správa inzerátu"
      className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4"
    >
      <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">Váš inzerát</h2>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={handleToggleSold} disabled={isBusy} className={buttonClass}>
          {isSold ? 'Znovu nabízet' : 'Označit jako prodané'}
        </button>

        {isConfirmingDelete ? (
          <>
            <button
              type="button"
              onClick={handleDelete}
              disabled={isBusy}
              className="rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-400 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isBusy ? 'Mažu...' : 'Ano, smazat'}
            </button>
            <button
              type="button"
              onClick={() => setIsConfirmingDelete(false)}
              disabled={isBusy}
              className={buttonClass}
            >
              Zrušit
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setIsConfirmingDelete(true)}
            disabled={isBusy}
            className={`${buttonClass} text-rose-300`}
          >
            Smazat inzerát
          </button>
        )}
      </div>

      {hasError && (
        <p role="alert" className="text-sm text-rose-300">
          Změnu se nepodařilo uložit. Zkuste to prosím znovu.
        </p>
      )}
    </section>
  )
}