import { useState, type FormEvent } from 'react'
import { ApiError, api } from '../../lib/api'
import type { VenueBookingSettings, VenueOpeningHours } from '../../types/venue'

interface VenueOpeningHoursEditorProps {
  venueProfileId: string
  settings: VenueBookingSettings
}

interface EditableOpeningHours extends VenueOpeningHours {
  openTime: string
  closeTime: string
}

const WEEKDAY_LABELS = ['Neděle', 'Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota']
const ORDERED_WEEKDAYS = [1, 2, 3, 4, 5, 6, 0]

function getOpeningHours(settings: VenueBookingSettings): EditableOpeningHours[] {
  const savedHours = new Map(settings.openingHours.map((hours) => [hours.weekday, hours]))
  return WEEKDAY_LABELS.map((_, weekday) => {
    const hours = savedHours.get(weekday)
    return {
      weekday,
      isClosed: hours?.isClosed ?? true,
      openTime: hours?.openTime ?? '14:00',
      closeTime: hours?.closeTime ?? '22:00',
    }
  })
}

export function VenueOpeningHoursEditor({
  venueProfileId,
  settings,
}: VenueOpeningHoursEditorProps) {
  const [timeZone, setTimeZone] = useState(settings.timeZone)
  const [openingHours, setOpeningHours] = useState(() => getOpeningHours(settings))
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const updateOpeningHour = (
    weekday: number,
    changes: Partial<Pick<EditableOpeningHours, 'isClosed' | 'openTime' | 'closeTime'>>
  ) => {
    setOpeningHours((current) =>
      current.map((hours) => (hours.weekday === weekday ? { ...hours, ...changes } : hours))
    )
  }

  const applyPreset = (preset: 'afternoon' | 'cafe' | 'copyMonday') => {
    if (preset === 'afternoon') {
      setOpeningHours((current) =>
        current.map((h) => ({
          ...h,
          isClosed: false,
          openTime: h.weekday === 0 || h.weekday === 6 ? '10:00' : '14:00',
          closeTime: '22:00',
        }))
      )
    } else if (preset === 'cafe') {
      setOpeningHours((current) =>
        current.map((h) => ({ ...h, isClosed: false, openTime: '10:00', closeTime: '22:00' }))
      )
    } else {
      setOpeningHours((current) => {
        const monday = current.find((h) => h.weekday === 1)
        if (!monday) return current
        return current.map((h) =>
          h.weekday >= 1 && h.weekday <= 5
            ? { ...h, isClosed: monday.isClosed, openTime: monday.openTime, closeTime: monday.closeTime }
            : h
        )
      })
    }
  }

  const saveOpeningHours = async (event: FormEvent) => {
    event.preventDefault()
    setErrorMessage(null)
    setSuccessMessage(null)
    setIsSaving(true)
    try {
      await api.put(`/venues/${venueProfileId}/booking-settings`, {
        timeZone,
        openingHours: openingHours.map((hours) => ({
          ...hours,
          openTime: hours.isClosed ? null : hours.openTime,
          closeTime: hours.isClosed ? null : hours.closeTime,
        })),
      })
      setSuccessMessage('Otevírací dobu a časové pásmo jsme uložili.')
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Nastavení se nepodařilo uložit. Zkontrolujte údaje a zkuste to znovu.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={(event) => void saveOpeningHours(event)} className="space-y-4">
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

      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="block max-w-xs flex-1 space-y-1 text-sm font-medium text-slate-300">
          Časové pásmo herny
          <input
            required
            maxLength={100}
            value={timeZone}
            onChange={(event) => setTimeZone(event.target.value)}
            placeholder="Europe/Prague"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-amber-400"
          />
        </label>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset('afternoon')}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
          >
            Odpolední herna
          </button>
          <button
            type="button"
            onClick={() => applyPreset('cafe')}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
          >
            Denně 10–22
          </button>
          <button
            type="button"
            onClick={() => applyPreset('copyMonday')}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
          >
            Kopírovat Po na Po–Pá
          </button>
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-semibold text-slate-200">Otevírací doba (Po–Ne)</legend>
        {ORDERED_WEEKDAYS.map((weekday) => {
          const hours = openingHours.find((item) => item.weekday === weekday)!
          return (
            <div
              key={hours.weekday}
              className="grid items-center gap-3 rounded-lg bg-slate-950/60 p-3 sm:grid-cols-[1fr_auto_1fr_1fr]"
            >
              <span className="text-sm font-medium text-slate-200">
                {WEEKDAY_LABELS[hours.weekday]}
              </span>
              <label className="flex items-center gap-2 text-sm text-slate-400">
                <input
                  type="checkbox"
                  checked={hours.isClosed}
                  onChange={(event) =>
                    updateOpeningHour(hours.weekday, { isClosed: event.target.checked })
                  }
                  className="accent-amber-500"
                />
                Zavřeno
              </label>
              <label className="space-y-1 text-xs text-slate-400">
                Otevření
                <input
                  type="time"
                  required={!hours.isClosed}
                  disabled={hours.isClosed}
                  value={hours.openTime}
                  onChange={(event) =>
                    updateOpeningHour(hours.weekday, { openTime: event.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white disabled:opacity-50"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-400">
                Zavření
                <input
                  type="time"
                  required={!hours.isClosed}
                  disabled={hours.isClosed}
                  value={hours.closeTime}
                  onChange={(event) =>
                    updateOpeningHour(hours.weekday, { closeTime: event.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-white disabled:opacity-50"
                />
              </label>
            </div>
          )
        })}
      </fieldset>
      <button
        type="submit"
        disabled={isSaving}
        className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
      >
        {isSaving ? 'Ukládám…' : 'Uložit otevírací dobu'}
      </button>
    </form>
  )
}
