import { useEffect, useState } from 'react'
import { ApiError, api } from '../../lib/api'
import type { VenueGameLoan } from '../../types/venue'

interface VenueGameLoansListProps {
  venueProfileId?: string
  isEmbedded?: boolean
}

function formatLoanDate(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    dateStyle: 'medium',
    timeZone,
  }).format(new Date(value))
}

export function VenueGameLoansList({
  venueProfileId,
  isEmbedded = false,
}: VenueGameLoansListProps) {
  const [loans, setLoans] = useState<VenueGameLoan[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [returningLoanId, setReturningLoanId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const isOwnerView = Boolean(venueProfileId)

  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    setLoans([])
    setErrorMessage(null)
    const endpoint = venueProfileId
      ? `/venues/${venueProfileId}/game-loans`
      : '/venues/game-loans/mine'

    api
      .get<{ loans: VenueGameLoan[] }>(endpoint, { limit: 50 })
      .then(({ loans: venueGameLoans }) => {
        if (!isCancelled) setLoans(venueGameLoans)
      })
      .catch(() => {
        if (!isCancelled) {
          setErrorMessage('Výpůjčky se nepodařilo načíst. Zkuste to prosím znovu.')
        }
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [venueProfileId])

  const markReturned = async (loanId: string) => {
    if (!venueProfileId) return
    setErrorMessage(null)
    setReturningLoanId(loanId)
    try {
      await api.patch(`/venues/${venueProfileId}/game-loans/${loanId}/return`, {})
      setLoans((current) => current.filter((loan) => loan.id !== loanId))
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError && error.status === 409
          ? 'Výpůjčka už byla změněna. Obnovte stránku a zkuste to znovu.'
          : 'Vrácení hry se nepodařilo zaznamenat. Zkuste to prosím znovu.'
      )
    } finally {
      setReturningLoanId(null)
    }
  }

  return (
    <section
      className={
        isEmbedded
          ? 'space-y-4'
          : 'space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5'
      }
    >
      <header>
        <h2 className="text-xl font-bold text-white">
          {isOwnerView ? 'Vypůjčené hry této herny' : 'Moje výpůjčky her'}
        </h2>
      </header>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
          {errorMessage}
        </p>
      )}
      {isLoading ? (
        <p className="text-sm text-slate-400">Načítání výpůjček…</p>
      ) : loans.length === 0 ? (
        <p className="text-sm text-slate-400">
          {isOwnerView ? 'Momentálně nejsou vypůjčené žádné hry.' : 'Zatím nemáte žádné výpůjčky.'}
        </p>
      ) : (
        <ul className="divide-y divide-slate-800">
          {loans.map((loan) => (
            <li
              key={loan.id}
              className={`flex flex-wrap items-center justify-between gap-3 py-3 ${
                loan.isOverdue ? 'rounded-xl bg-rose-500/5 px-3 -mx-3' : ''
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-white">{loan.game.title}</p>
                  {loan.isOverdue && (
                    <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-300">
                      Po termínu
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-300">
                  {isOwnerView ? `Vypůjčil(a): ${loan.user.username}` : loan.venueProfile.name}
                </p>
                <p className="text-xs text-slate-400">
                  Vypůjčeno {formatLoanDate(loan.borrowedAt, loan.venueProfile.timeZone)} ·{' '}
                  {loan.status === 'RETURNED'
                    ? `Vráceno ${loan.returnedAt ? formatLoanDate(loan.returnedAt, loan.venueProfile.timeZone) : ''}`
                    : `Vrátit do ${formatLoanDate(loan.dueAt, loan.venueProfile.timeZone)}`}
                </p>
              </div>
              {isOwnerView && loan.status === 'BORROWED' && (
                <button
                  type="button"
                  disabled={returningLoanId === loan.id}
                  onClick={() => void markReturned(loan.id)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300 disabled:opacity-50"
                >
                  {returningLoanId === loan.id ? 'Ukládám…' : 'Označit jako vrácené'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
