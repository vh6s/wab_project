import { useState, type FormEvent } from 'react'
import { useAuth } from '../../context/AuthContext'
import { ApiError, api } from '../../lib/api'
import type { VenueAvailabilitySlot, VenueReservation } from '../../types/venue'

interface VenueBookingFormProps {
  venueProfileId: string
  timeZone: string
}

function getLocalDate(timeZone: string, daysAhead = 0): string {
  const date = new Date()
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  const localDate = new Date(`${values.year}-${values.month}-${values.day}T12:00:00.000Z`)
  localDate.setUTCDate(localDate.getUTCDate() + daysAhead)
  return localDate.toISOString().slice(0, 10)
}

function formatTime(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(new Date(value))
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback
  if (error.status === 401) return 'Pro rezervaci se prosím přihlaste.'
  if (error.status === 409) return 'Tento termín už není dostupný. Vyberte si prosím jiný.'
  if (error.status === 400) return 'Zkontrolujte zvolený termín a počet hráčů.'
  return fallback
}

export function VenueBookingForm({ venueProfileId, timeZone }: VenueBookingFormProps) {
  const { isAuthenticated, login } = useAuth()
  const [date, setDate] = useState(() => getLocalDate(timeZone))
  const [durationMinutes, setDurationMinutes] = useState(120)
  const [partySize, setPartySize] = useState(2)
  const [slots, setSlots] = useState<VenueAvailabilitySlot[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [bookingTableId, setBookingTableId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const searchAvailability = async (
    selectedDate = date,
    selectedDuration = durationMinutes,
    selectedPartySize = partySize,
    preserveSuccess = false
  ) => {
    setErrorMessage(null)
    if (!preserveSuccess) setSuccessMessage(null)
    setSlots([])
    setHasSearched(false)
    setIsLoading(true)
    try {
      const result = await api.get<{ slots: VenueAvailabilitySlot[] }>(
        `/venues/${venueProfileId}/availability`,
        {
          date: selectedDate,
          durationMinutes: selectedDuration,
          partySize: selectedPartySize,
        }
      )
      setSlots(result.slots)
      setHasSearched(true)
    } catch (error: unknown) {
      setErrorMessage(getErrorMessage(error, 'Volné termíny se nepodařilo načíst. Zkuste to znovu.'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleSearch = async (event: FormEvent) => {
    event.preventDefault()
    await searchAvailability()
  }

  const handleBook = async (slot: VenueAvailabilitySlot, tableId: string) => {
    if (!isAuthenticated) {
      await login()
      return
    }
    setErrorMessage(null)
    setSuccessMessage(null)
    setBookingTableId(tableId)
    try {
      const { reservation } = await api.post<{ reservation: VenueReservation }>(
        `/venues/${venueProfileId}/reservations`,
        { tableId, startAt: slot.startAt, durationMinutes, partySize }
      )
      setSuccessMessage(
        `Rezervace stolu ${reservation.table.name} je potvrzená na ${formatTime(slot.startAt, timeZone)}.`
      )
      await searchAvailability(date, durationMinutes, partySize, true)
    } catch (error: unknown) {
      setErrorMessage(getErrorMessage(error, 'Rezervaci se nepodařilo vytvořit. Zkuste to znovu.'))
    } finally {
      setBookingTableId(null)
    }
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
      <header>
        <h2 className="text-xl font-bold text-white">Rezervovat stůl</h2>
        <p className="mt-1 text-sm text-slate-400">
          Vyberte termín a stůl. Rezervace se potvrdí ihned.
        </p>
      </header>

      <form onSubmit={(event) => void handleSearch(event)} className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-sm text-slate-300">
          Datum
          <input
            type="date"
            required
            min={getLocalDate(timeZone)}
            max={getLocalDate(timeZone, 60)}
            value={date}
            onChange={(event) => {
              setDate(event.target.value)
              setSlots([])
              setHasSearched(false)
              setErrorMessage(null)
              setSuccessMessage(null)
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
          />
        </label>
        <label className="space-y-1 text-sm text-slate-300">
          Délka rezervace
          <select
            value={durationMinutes}
            onChange={(event) => {
              setDurationMinutes(Number(event.target.value))
              setSlots([])
              setHasSearched(false)
              setErrorMessage(null)
              setSuccessMessage(null)
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
          >
            {Array.from({ length: 7 }, (_, index) => 60 + index * 30).map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes % 60 === 0
                  ? `${minutes / 60} hod.`
                  : `${Math.floor(minutes / 60)} hod. ${minutes % 60} min.`}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm text-slate-300">
          Počet hráčů
          <input
            type="number"
            min={1}
            max={100}
            required
            value={partySize}
            onChange={(event) => {
              setPartySize(Number(event.target.value))
              setSlots([])
              setHasSearched(false)
              setErrorMessage(null)
              setSuccessMessage(null)
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
          />
        </label>
        <button
          type="submit"
          disabled={isLoading}
          className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 sm:col-span-3 sm:justify-self-start"
        >
          {isLoading ? 'Hledám volné stoly…' : 'Zobrazit volné termíny'}
        </button>
      </form>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
          {errorMessage}
        </p>
      )}
      {successMessage && (
        <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {successMessage}
        </p>
      )}

      {hasSearched && !isLoading && slots.length === 0 && (
        <p className="text-sm text-slate-400">Pro zvolený termín nejsou volné stoly.</p>
      )}
      {slots.length > 0 && (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {slots.map((slot) => {
            const hasAvailableTables = slot.tables.some((table) => table.isAvailable)
            return (
              <li
                key={slot.startAt}
                className={`h-full rounded-xl border p-4 ${
                  hasAvailableTables
                    ? 'border-slate-800 bg-slate-950/60'
                    : 'border-slate-700 bg-slate-800/50 opacity-60'
                }`}
              >
                <p className="font-semibold text-white">
                  {formatTime(slot.startAt, timeZone)}–{formatTime(slot.endAt, timeZone)}
                </p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {slot.tables.map((table) => (
                    <li key={table.id}>
                      <button
                        type="button"
                        disabled={bookingTableId !== null || !isAuthenticated || !table.isAvailable}
                        onClick={() => void handleBook(slot, table.id)}
                        title={
                          !table.isAvailable
                            ? 'Tento stůl je v tomto čase obsazený.'
                            : !isAuthenticated
                              ? 'Přihlaste se pro vytvoření rezervace.'
                              : undefined
                        }
                        className={`rounded-lg border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50 ${
                          table.isAvailable
                            ? 'border-slate-700 text-slate-200 hover:border-amber-500 hover:text-amber-300'
                            : 'cursor-not-allowed border-slate-700 bg-slate-800 text-slate-500'
                        }`}
                      >
                        {bookingTableId === table.id
                          ? 'Potvrzuji…'
                          : `${table.name} · ${table.capacity} míst`}
                      </button>
                    </li>
                  ))}
                </ul>
                {!isAuthenticated && hasAvailableTables && (
                  <button
                    type="button"
                    onClick={() => void login()}
                    className="mt-3 text-sm text-amber-300 hover:text-amber-200"
                  >
                    Přihlaste se a rezervujte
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
