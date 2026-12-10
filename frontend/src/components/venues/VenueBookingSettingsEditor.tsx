import { useEffect, useState } from 'react'
import { ApiError, api } from '../../lib/api'
import type { VenueBookingSettings } from '../../types/venue'
import { VenueOpeningHoursEditor } from './VenueOpeningHoursEditor'
import { VenueReservationsList } from './VenueReservationsList'
import { VenueTablesEditor } from './VenueTablesEditor'

interface VenueBookingSettingsEditorProps {
  venueProfileId: string
}

export function VenueBookingSettingsEditor({
  venueProfileId,
}: VenueBookingSettingsEditorProps) {
  const [settings, setSettings] = useState<VenueBookingSettings | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    setSettings(null)
    setErrorMessage(null)
    api
      .get<{ settings: VenueBookingSettings }>(`/venues/${venueProfileId}/booking-settings`)
      .then(({ settings: venueSettings }) => {
        if (!isCancelled) setSettings(venueSettings)
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setErrorMessage(
            error instanceof ApiError
              ? error.message
              : 'Nastavení rezervací se nepodařilo načíst. Zkuste to prosím znovu.'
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

  return (
    <section className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <header>
        <h2 className="text-xl font-bold text-white">Rezervace stolů</h2>
        <p className="mt-1 text-sm text-slate-400">
          Přidejte stoly, nastavte jejich kapacitu a určete, kdy je herna otevřená.
        </p>
      </header>
      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
          {errorMessage}
        </p>
      )}
      {isLoading ? (
        <p className="text-sm text-slate-400">Načítání nastavení rezervací…</p>
      ) : settings ? (
        <>
          <VenueOpeningHoursEditor venueProfileId={venueProfileId} settings={settings} />
          <VenueTablesEditor
            key={venueProfileId}
            venueProfileId={venueProfileId}
            initialTables={settings.tables}
          />
          <VenueReservationsList venueProfileId={venueProfileId} />
        </>
      ) : null}
    </section>
  )
}
