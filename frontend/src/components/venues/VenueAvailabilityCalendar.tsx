import {
  formatDurationLabel,
  formatLongDateCz,
  formatTimeInZone,
  groupSlotsByPeriod,
} from '../../lib/venue-calendar'
import { useVenueAvailabilityCalendar } from '../../hooks/useVenueAvailabilityCalendar'
import { CalendarIcon, ClockIcon } from './VenueIcons'
import { VenueMonthCalendarGrid } from './VenueMonthCalendarGrid'

interface VenueAvailabilityCalendarProps {
  venueProfileId: string
  timeZone: string
  hasTables: boolean
}

const PARTY_SIZES = [2, 3, 4, 5, 6, 8]
const DURATIONS = [60, 90, 120, 150, 180, 240]

export function VenueAvailabilityCalendar({
  venueProfileId,
  timeZone,
  hasTables,
}: VenueAvailabilityCalendarProps) {
  const cal = useVenueAvailabilityCalendar(venueProfileId, timeZone)
  const selectedSlot = cal.slots.find((s) => s.startAt === cal.selectedSlotStartAt) ?? null
  const slotGroups = groupSlotsByPeriod(cal.slots, timeZone)

  return (
    <section id="booking-calendar" className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-white">
            <CalendarIcon className="h-5 w-5 text-amber-400" />
            Kalendář volných termínů
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Vyberte počet hráčů, délku hry a volný den v kalendáři. Rezervace se potvrdí ihned.
          </p>
        </div>
      </header>

      {!hasTables ? (
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-5 text-sm text-slate-400">
          Tato herna zatím nemá v systému přidané stoly pro online rezervaci.
        </div>
      ) : (
        <>
          <div className="grid gap-4 rounded-xl border border-slate-800 bg-slate-950/50 p-4 sm:grid-cols-2">
            <div className="space-y-2">
              <span className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Počet hráčů
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PARTY_SIZES.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => cal.setPartySize(size)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                      cal.partySize === size
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-500/50'
                    }`}
                  >
                    {size}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={100}
                  aria-label="Vlastní počet hráčů"
                  value={cal.partySize}
                  onChange={(e) => cal.setPartySize(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
                  className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-center text-xs font-semibold text-white"
                />
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Délka rezervace
              </span>
              <div className="flex flex-wrap gap-1.5">
                {DURATIONS.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    onClick={() => cal.setDurationMinutes(minutes)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                      cal.durationMinutes === minutes
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-500/50'
                    }`}
                  >
                    {formatDurationLabel(minutes)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {cal.errorMessage && (
            <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
              {cal.errorMessage}
            </p>
          )}
          {cal.successMessage && (
            <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
              {cal.successMessage}
            </p>
          )}

          <div className="grid gap-5 lg:grid-cols-12 items-start">
            <div className="lg:col-span-6">
              <VenueMonthCalendarGrid
                month={cal.month}
                days={cal.calendarDays}
                selectedDate={cal.selectedDate}
                canGoPrevMonth={cal.canGoPrevMonth}
                canGoNextMonth={cal.canGoNextMonth}
                onPrevMonth={cal.goToPrevMonth}
                onNextMonth={cal.goToNextMonth}
                onSelectDate={cal.setSelectedDate}
                isLoading={cal.calendarLoading}
              />
            </div>

            <div className="lg:col-span-6 space-y-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-white sm:text-base">
                  <ClockIcon className="h-4 w-4 text-amber-400" />
                  {formatLongDateCz(cal.selectedDate)}
                </h3>
                {cal.selectedDayMeta?.openTime && cal.selectedDayMeta?.closeTime && (
                  <p className="mt-0.5 text-xs text-slate-400">
                    Otevřeno {cal.selectedDayMeta.openTime}–{cal.selectedDayMeta.closeTime}
                  </p>
                )}
              </div>

              {cal.slotsLoading ? (
                <p className="py-6 text-center text-sm text-slate-400">Načítám volné časy…</p>
              ) : cal.slots.length === 0 ? (
                <p className="py-6 text-sm text-slate-400">
                  {cal.selectedDayMeta?.status === 'CLOSED'
                    ? 'V tento den má herna zavřeno.'
                    : cal.selectedDayMeta?.status === 'NO_CAPACITY'
                      ? `Pro ${cal.partySize} hráčů zde není dostatečně velký stůl.`
                      : 'Pro zvolený den a délku hry už nejsou volné časy.'}
                </p>
              ) : (
                <>
                  <div className="space-y-3">
                    {slotGroups.map((group) => (
                      <div key={group.label} className="space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          {group.label}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {group.items.map((slot) => {
                            const freeCount = slot.tables.filter((t) => t.isAvailable).length
                            const isSelected = slot.startAt === cal.selectedSlotStartAt
                            return (
                              <button
                                key={slot.startAt}
                                type="button"
                                onClick={() => cal.setSelectedSlotStartAt(slot.startAt)}
                                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                  isSelected
                                    ? 'border-amber-400 bg-amber-500 text-slate-950 font-bold'
                                    : freeCount > 0
                                      ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-500/60'
                                      : 'border-slate-800 bg-slate-950 text-slate-500'
                                }`}
                              >
                                {formatTimeInZone(slot.startAt, timeZone)}
                                <span className={`ml-1 text-[10px] ${isSelected ? 'text-slate-900' : 'text-emerald-400'}`}>
                                  ({freeCount})
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  {selectedSlot && (
                    <div className="space-y-3 border-t border-slate-800 pt-3">
                      <p className="text-xs font-semibold text-slate-300">
                        Vyberte stůl pro termín {formatTimeInZone(selectedSlot.startAt, timeZone)}–{formatTimeInZone(selectedSlot.endAt, timeZone)}:
                      </p>

                      <label className="block space-y-1 text-xs text-slate-400">
                        Poznámka pro obsluhu (volitelné)
                        <input
                          type="text"
                          maxLength={300}
                          value={cal.note}
                          onChange={(e) => cal.setNote(e.target.value)}
                          placeholder="Např. přineseme si Dunu, potřebujeme místo na velkou mapu…"
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                        />
                      </label>

                      <div className="flex flex-wrap gap-2">
                        {selectedSlot.tables.map((table) => (
                          <button
                            key={table.id}
                            type="button"
                            disabled={!table.isAvailable || cal.bookingTableId !== null}
                            onClick={() => void cal.handleBookTable(table.id)}
                            className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                              table.isAvailable
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:border-amber-400 hover:bg-amber-500 hover:text-slate-950'
                                : 'cursor-not-allowed border-slate-800 bg-slate-900 text-slate-500'
                            }`}
                          >
                            {cal.bookingTableId === table.id
                              ? 'Potvrzuji…'
                              : table.isAvailable
                                ? `Rezervovat ${table.name} (${table.capacity} míst)`
                                : `${table.name} · obsazeno`}
                          </button>
                        ))}
                      </div>

                      {!cal.isAuthenticated && (
                        <button
                          type="button"
                          onClick={() => void cal.login()}
                          className="text-xs font-semibold text-amber-300 hover:text-amber-200"
                        >
                          Pro dokončení rezervace se přihlaste →
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  )
}
