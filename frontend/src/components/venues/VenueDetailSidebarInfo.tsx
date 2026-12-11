import { getEffectiveVenueCoordinates } from '../../lib/venue-geo'
import type { VenueProfile } from '../../types/venue'
import { VenuesInteractiveMap } from './VenuesInteractiveMap'
import { ClockIcon, MapPinIcon } from './VenueIcons'

interface VenueDetailSidebarInfoProps {
  venue: VenueProfile
}

const ORDERED_WEEKDAYS = [1, 2, 3, 4, 5, 6, 0]
const WEEKDAY_NAMES: Record<number, string> = {
  0: 'Neděle',
  1: 'Pondělí',
  2: 'Úterý',
  3: 'Středa',
  4: 'Čtvrtek',
  5: 'Pátek',
  6: 'Sobota',
}

function getTodayWeekdayInZone(timeZone: string): number {
  const iso = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  return new Date(`${iso}T12:00:00.000Z`).getUTCDay()
}

export function VenueDetailSidebarInfo({ venue }: VenueDetailSidebarInfoProps) {
  const coords = getEffectiveVenueCoordinates(venue)
  const hoursByWeekday = new Map((venue.openingHours ?? []).map((h) => [h.weekday, h]))
  const todayWeekday = getTodayWeekdayInZone(venue.timeZone)

  return (
    <aside className="space-y-5">
      {coords && (
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <MapPinIcon className="h-4 w-4 text-amber-400" />
              Kde nás najdete
            </h2>
            {coords.isApproximate && (
              <span className="text-[11px] text-slate-400">Podle města</span>
            )}
          </div>
          <VenuesInteractiveMap
            venues={[venue]}
            selectedVenueId={venue.id}
            onSelectVenue={() => {}}
            userLocation={null}
            heightClassName="h-56"
            showSelectedOverlay={false}
          />
          <p className="text-xs text-slate-300">
            {[venue.address, venue.city].filter(Boolean).join(', ')}
          </p>
        </section>
      )}

      <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-white">
          <ClockIcon className="h-4 w-4 text-amber-400" />
          Otevírací doba
        </h2>
        {hoursByWeekday.size === 0 ? (
          <p className="text-xs text-slate-400">Otevírací doba zatím nebyla nastavena.</p>
        ) : (
          <ul className="space-y-1.5 text-xs">
            {ORDERED_WEEKDAYS.map((weekday) => {
              const entry = hoursByWeekday.get(weekday)
              const isToday = weekday === todayWeekday
              return (
                <li
                  key={weekday}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 ${
                    isToday ? 'bg-amber-500/10 text-amber-200 font-semibold' : 'text-slate-300'
                  }`}
                >
                  <span>{WEEKDAY_NAMES[weekday]}</span>
                  <span>
                    {!entry || entry.isClosed || !entry.openTime || !entry.closeTime
                      ? 'Zavřeno'
                      : `${entry.openTime}–${entry.closeTime}`}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </aside>
  )
}
