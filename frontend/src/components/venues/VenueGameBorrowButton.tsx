import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { ApiError, api } from '../../lib/api'
import type { VenueGameLoan } from '../../types/venue'

interface VenueGameBorrowButtonProps {
  venueProfileId: string
  gameId: string
  availableCopies: number
  timeZone: string
  onBorrowed: () => void
}

function formatDueDate(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    dateStyle: 'medium',
    timeZone,
  }).format(new Date(value))
}

export function VenueGameBorrowButton({
  venueProfileId,
  gameId,
  availableCopies,
  timeZone,
  onBorrowed,
}: VenueGameBorrowButtonProps) {
  const { isAuthenticated, login } = useAuth()
  const [isBorrowing, setIsBorrowing] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const borrowGame = async () => {
    if (!isAuthenticated) {
      await login()
      return
    }

    setErrorMessage(null)
    setSuccessMessage(null)
    setIsBorrowing(true)
    try {
      const { loan } = await api.post<{ loan: VenueGameLoan }>(
        `/venues/${venueProfileId}/game-loans`,
        { gameId }
      )
      setSuccessMessage(`Výpůjčka potvrzena. Hru vraťte do ${formatDueDate(loan.dueAt, timeZone)}.`)
      onBorrowed()
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError && error.status === 409
          ? 'Tuto hru nyní nelze vypůjčit. Obnovte profil herny a zkuste to znovu.'
          : 'Hru se nepodařilo vypůjčit. Zkuste to prosím znovu.'
      )
    } finally {
      setIsBorrowing(false)
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs text-slate-400">
        {availableCopies > 0
          ? `K dispozici: ${availableCopies} ${
              new Intl.PluralRules('cs').select(availableCopies) === 'other' ? 'kopií' : 'kopie'
            }`
          : 'Všechny kopie jsou vypůjčené'}
      </p>
      <button
        type="button"
        disabled={isBorrowing || availableCopies === 0}
        onClick={() => void borrowGame()}
        className="rounded-lg bg-amber-500 px-3 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isBorrowing ? 'Potvrzuji…' : 'Vypůjčit na 7 dní'}
      </button>
      {errorMessage && <p role="alert" className="text-xs text-rose-300">{errorMessage}</p>}
      {successMessage && <p role="status" className="text-xs text-emerald-300">{successMessage}</p>}
    </div>
  )
}
