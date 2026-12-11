import { useEffect, useState } from 'react'
import { ApiError, api } from '../../lib/api'
import type { VenueReservation } from '../../types/venue'

interface VenueReservationsListProps {
  venueProfileId?: string
}

function formatReservationDate(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(value))
}

function getPartySizeLabel(partySize: number): string {
  if (partySize === 1) return 'hráč'
  if (partySize >= 2 && partySize <= 4) return 'hráči'
  return 'hráčů'
}

export function VenueReservationsList({ venueProfileId }: VenueReservationsListProps) {
  const [reservations, setReservations] = useState<VenueReservation[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const isOwnerView = Boolean(venueProfileId)

  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    setReservations([])
    setErrorMessage(null)
    const endpoint = venueProfileId
      ? `/venues/${venueProfileId}/reservations`
      : '/venues/reservations/mine'
    api
      .get<{ reservations: VenueReservation[] }>(endpoint, { limit: 50 })
      .then(({ reservations: venueReservations }) => {
        if (!isCancelled) setReservations(venueReservations)
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setErrorMessage(
            error instanceof ApiError
              ? error.message
              : 'Rezervace se nepodařilo načíst. Zkuste to prosím znovu.'
          )
        }
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })
    return () => {
      isCancelled = true
    }
  }, [venueProfileId])

  const cancelReservation = async (reservationId: string) => {
    setErrorMessage(null)
    setCancellingId(reservationId)
    const endpoint = isOwnerView
      ? `/venues/${venueProfileId}/reservations/${reservationId}`
      : `/venues/reservations/${reservationId}`
    try {
      await api.delete(endpoint)
      setReservations((current) =>
        current.map((reservation) =>
          reservation.id === reservationId
            ? { ...reservation, status: 'CANCELLED' }
            : reservation
        )
      )
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Rezervaci se nepodařilo zrušit. Zkuste to prosím znovu.'
      )
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <header>
        <h2 className="text-xl font-bold text-white">
          {isOwnerView ? 'Nadcházející rezervace této herny' : 'Moje rezervace stolů'}
        </h2>
      </header>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
          {errorMessage}
        </p>
      )}
      {isLoading ? (
        <p className="text-sm text-slate-400">Načítání rezervací…</p>
      ) : reservations.length === 0 ? (
        <p className="text-sm text-slate-400">Zatím tu nejsou žádné rezervace.</p>
      ) : (
        <ul className="divide-y divide-slate-800">
          {reservations.map((reservation) => {
            const { venueProfile } = reservation.table
            const canCancel =
              reservation.status === 'CONFIRMED' && new Date(reservation.startAt) > new Date()
            return (
              <li key={reservation.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  {!isOwnerView && (
                    <p className="font-semibold text-white">
                      {venueProfile.name} · {reservation.table.name}
                    </p>
                  )}
                  {isOwnerView && (
                    <p className="font-semibold text-white">
                      {reservation.user.username} · {reservation.table.name}
                    </p>
                  )}
                  <p className="text-sm text-slate-300">
                    {formatReservationDate(reservation.startAt, venueProfile.timeZone)}
                    {' – '}
                    {formatReservationDate(reservation.endAt, venueProfile.timeZone)}
                  </p>
                  <p className="text-xs text-slate-400">
                    {reservation.partySize} {getPartySizeLabel(reservation.partySize)} ·{' '}
                    {reservation.status === 'CONFIRMED' ? 'Potvrzená' : 'Zrušená'}
                  </p>
                  {reservation.note && (
                    <p className="mt-1 text-xs text-amber-200/90">Poznámka: {reservation.note}</p>
                  )}
                </div>
                {canCancel && (
                  <button
                    type="button"
                    disabled={cancellingId === reservation.id}
                    onClick={() => void cancelReservation(reservation.id)}
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-50"
                  >
                    {cancellingId === reservation.id ? 'Ruším…' : 'Zrušit rezervaci'}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
