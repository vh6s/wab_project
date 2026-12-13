import { useMemo } from 'react'
import { useVenueOwnerSchedule } from '../../hooks/useVenueOwnerSchedule'
import {
  buildMondayFirstMonthGrid,
  formatLongDateCz,
  formatTimeInZone,
  getMinutesInZone,
  getMonthLabelCz,
  minutesToHm,
  shiftMonthString,
  WEEKDAY_SHORT_CZ,
} from '../../lib/venue-calendar'
import { CalendarIcon } from './VenueIcons'
import { VenueReservationsList } from './VenueReservationsList'

interface VenueOwnerScheduleCalendarProps {
  venueProfileId: string
  timeZone: string
  isPublished: boolean
}

export function VenueOwnerScheduleCalendar({
  venueProfileId,
  timeZone,
  isPublished,
}: VenueOwnerScheduleCalendarProps) {
  const s = useVenueOwnerSchedule(venueProfileId, timeZone)
  const month = s.selectedDate.slice(0, 7)
  const monthCells = useMemo(() => buildMondayFirstMonthGrid(month), [month])
  const selectedTable = s.schedule?.tables.find((t) => t.id === s.walkInTableId)

  return (
    <div className="space-y-6">
      {s.errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
          {s.errorMessage}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-12 items-start">
        <section className="min-w-0 lg:col-span-4 space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => s.setSelectedDate(`${shiftMonthString(month, -1)}-01`)} className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-amber-500/50">←</button>
            <h2 className="text-sm font-bold text-white">{getMonthLabelCz(month)}</h2>
            <button type="button" onClick={() => s.setSelectedDate(`${shiftMonthString(month, 1)}-01`)} className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-amber-500/50">→</button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-500">
            {WEEKDAY_SHORT_CZ.map((d) => <div key={d}>{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {monthCells.map((iso, idx) => {
              if (!iso) return <div key={`empty-${idx}`} className="h-10" />
              const count = s.schedule?.monthReservationCounts[iso] ?? 0
              const isSelected = iso === s.selectedDate
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => s.setSelectedDate(iso)}
                  className={`flex h-10 flex-col items-center justify-center rounded-lg border text-xs transition ${
                    isSelected
                      ? 'border-amber-400 bg-amber-500 text-slate-950 font-bold'
                      : count > 0
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-white hover:border-amber-400'
                        : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="leading-none">{Number(iso.slice(8, 10))}</span>
                  {count > 0 && (
                    <span className={`mt-0.5 text-[9px] leading-none ${isSelected ? 'text-slate-900' : 'text-emerald-300'}`}>
                      {count}×
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </section>

        <section className="min-w-0 lg:col-span-8 space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                <CalendarIcon className="h-5 w-5 text-amber-400" />
                Denní rozvrh stolů · {formatLongDateCz(s.selectedDate)}
              </h2>
              <p className="text-xs text-slate-400">
                {s.dayHours?.isClosed
                  ? 'Herna má tento den nastaveno zavřeno.'
                  : s.dayHours?.openTime && s.dayHours?.closeTime
                    ? `Otevřeno ${s.dayHours.openTime}–${s.dayHours.closeTime} · Kliknutím na volný čas předvyplníte rezervaci.`
                    : 'Otevírací doba není nastavena (zobrazen orientační rozsah 10:00–22:00).'}
              </p>
            </div>
            <button type="button" onClick={s.refresh} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-amber-500/50">
              Obnovit
            </button>
          </div>

          {s.isLoading ? (
            <p className="py-8 text-center text-sm text-slate-400">Načítám denní rozvrh…</p>
          ) : !s.schedule || s.schedule.tables.length === 0 ? (
            <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-400">
              V herně zatím nejsou žádné stoly. Přidejte je v záložce Otevírací doba a stoly.
            </p>
          ) : (
            <>
              <p className="text-[11px] text-slate-400 sm:hidden">
                Posunutím do strany zobrazíte další časy →
              </p>
              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/50">
              <table className="min-w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="sticky left-0 bg-slate-950 px-3 py-2 text-left font-semibold">Stůl</th>
                    {s.timelineSlots.map((slotMin) => (
                      <th key={slotMin} className="min-w-[44px] px-1 py-2 text-center font-normal">
                        {slotMin % 60 === 0 ? minutesToHm(slotMin) : ''}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {s.schedule.tables.map((table) => (
                    <tr key={table.id}>
                      <td className="sticky left-0 bg-slate-950 px-3 py-2 font-semibold text-white whitespace-nowrap">
                        {table.name} <span className="text-slate-400">({table.capacity})</span>
                      </td>
                      {s.timelineSlots.map((slotMin) => {
                        const booking = s.schedule!.reservations.find((res) => {
                          if (res.table.id !== table.id) return false
                          const startM = getMinutesInZone(res.startAt, s.schedule!.timeZone)
                          const endM = getMinutesInZone(res.endAt, s.schedule!.timeZone)
                          return slotMin >= startM && slotMin < endM
                        })
                        return (
                          <td key={slotMin} className="p-0.5">
                            {booking ? (
                              <button
                                type="button"
                                onClick={() => s.setSelectedReservation(booking)}
                                title={`${booking.user.username} (${booking.partySize} hráčů)`}
                                className="h-7 w-full rounded bg-amber-500/80 px-1 text-[10px] font-bold text-slate-950 hover:bg-amber-400 truncate"
                              >
                                {booking.user.username.slice(0, 4)}
                              </button>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Vybrat ${table.name} v ${minutesToHm(slotMin)}`}
                                onClick={() => {
                                  s.handleSelectTable(table.id)
                                  s.setWalkInTime(minutesToHm(slotMin))
                                  s.setSelectedReservation(null)
                                }}
                                className="h-7 w-full rounded bg-slate-900/70 hover:bg-emerald-500/20 border border-transparent hover:border-emerald-500/40"
                              />
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}

          {s.selectedReservation && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm">
              <div>
                <p className="font-bold text-white">
                  {s.selectedReservation.user.username} · {s.selectedReservation.table.name} ({s.selectedReservation.partySize} hráčů)
                </p>
                <p className="text-xs text-slate-200">
                  {formatTimeInZone(s.selectedReservation.startAt, timeZone)} – {formatTimeInZone(s.selectedReservation.endAt, timeZone)}
                </p>
                {s.selectedReservation.note && (
                  <p className="mt-1 text-xs text-amber-200">Poznámka: {s.selectedReservation.note}</p>
                )}
              </div>
              {new Date(s.selectedReservation.startAt) > new Date() && (
                <button
                  type="button"
                  disabled={s.cancellingId === s.selectedReservation.id}
                  onClick={() => void s.handleCancelReservation(s.selectedReservation!.id)}
                  className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
                >
                  {s.cancellingId === s.selectedReservation.id ? 'Ruším…' : 'Zrušit rezervaci'}
                </button>
              )}
            </div>
          )}

          {isPublished && s.schedule && s.schedule.tables.some((t) => t.isActive) && (
            <form onSubmit={(e) => void s.handleCreateWalkIn(e)} className="grid gap-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 sm:grid-cols-6 items-end">
              <label className="space-y-1 text-xs text-slate-300">
                Stůl
                <select value={s.walkInTableId} onChange={(e) => s.handleSelectTable(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white">
                  {s.schedule.tables.filter((t) => t.isActive).map((t) => (
                    <option key={t.id} value={t.id}>{t.name} ({t.capacity})</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs text-slate-300">
                Čas začátku
                <input type="time" step={1800} value={s.walkInTime} onChange={(e) => s.setWalkInTime(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white" />
              </label>
              <label className="space-y-1 text-xs text-slate-300">
                Délka
                <select value={s.walkInDuration} onChange={(e) => s.setWalkInDuration(Number(e.target.value))} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white">
                  {[60, 90, 120, 150, 180, 240].map((m) => <option key={m} value={m}>{m} min</option>)}
                </select>
              </label>
              <label className="space-y-1 text-xs text-slate-300">
                Počet hráčů
                <input type="number" min={1} max={selectedTable?.capacity ?? 100} value={s.walkInPartySize} onChange={(e) => s.setWalkInPartySize(Math.max(1, Number(e.target.value) || 1))} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white" />
              </label>
              <label className="space-y-1 text-xs text-slate-300">
                Poznámka
                <input type="text" maxLength={300} value={s.walkInNote} onChange={(e) => s.setWalkInNote(e.target.value)} placeholder="Jméno hosta…" className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white" />
              </label>
              <button type="submit" disabled={s.isCreatingWalkIn || !s.walkInTableId} className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50">
                {s.isCreatingWalkIn ? 'Ukládám…' : '+ Přidat rezervaci'}
              </button>
            </form>
          )}
        </section>
      </div>

      <VenueReservationsList key={`${venueProfileId}-${s.refreshTick}`} venueProfileId={venueProfileId} />
    </div>
  )
}
