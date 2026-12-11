import { buildMondayFirstMonthGrid, getMonthLabelCz, WEEKDAY_SHORT_CZ } from '../../lib/venue-calendar'
import type { VenueAvailabilityCalendarDay } from '../../types/venue'

interface VenueMonthCalendarGridProps {
  month: string
  days: VenueAvailabilityCalendarDay[]
  selectedDate: string
  canGoPrevMonth: boolean
  canGoNextMonth: boolean
  onPrevMonth: () => void
  onNextMonth: () => void
  onSelectDate: (date: string) => void
  isLoading: boolean
}

export function VenueMonthCalendarGrid({
  month,
  days,
  selectedDate,
  canGoPrevMonth,
  canGoNextMonth,
  onPrevMonth,
  onNextMonth,
  onSelectDate,
  isLoading,
}: VenueMonthCalendarGridProps) {
  const cells = buildMondayFirstMonthGrid(month)
  const dayByDate = new Map(days.map((day) => [day.date, day]))

  return (
    <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={!canGoPrevMonth}
          onClick={onPrevMonth}
          aria-label="Předchozí měsíc"
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm font-semibold text-slate-200 hover:border-amber-500/50 disabled:opacity-35"
        >
          ←
        </button>
        <h3 className="text-sm font-bold text-white sm:text-base">{getMonthLabelCz(month)}</h3>
        <button
          type="button"
          disabled={!canGoNextMonth}
          onClick={onNextMonth}
          aria-label="Následující měsíc"
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm font-semibold text-slate-200 hover:border-amber-500/50 disabled:opacity-35"
        >
          →
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {WEEKDAY_SHORT_CZ.map((label) => (
          <div key={label} className="py-1">
            {label}
          </div>
        ))}
      </div>

      {isLoading && days.length === 0 ? (
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: 35 }, (_, idx) => (
            <div key={idx} className="h-12 animate-pulse rounded-lg bg-slate-900" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-1">
          {cells.map((isoDate, index) => {
            if (!isoDate) {
              return <div key={`empty-${index}`} className="h-12" />
            }
            const info = dayByDate.get(isoDate)
            const dayNum = Number(isoDate.slice(8, 10))
            const isSelected = isoDate === selectedDate
            const isBookable = info?.status === 'AVAILABLE' || info?.status === 'FULL'
            const isAvailable = info?.status === 'AVAILABLE'

            let badge = '—'
            let tileClass = 'border-slate-900 bg-slate-950/30 text-slate-600 cursor-not-allowed'
            if (info?.status === 'AVAILABLE') {
              badge = `${info.availableSlotsCount} vol.`
              tileClass = isSelected
                ? 'border-amber-400 bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100 hover:border-amber-400'
            } else if (info?.status === 'FULL') {
              badge = 'Obsazeno'
              tileClass = isSelected
                ? 'border-amber-400 bg-rose-500/25 text-white'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-200 hover:border-rose-400'
            } else if (info?.status === 'CLOSED') {
              badge = 'Zavřeno'
              tileClass = 'border-slate-800/70 bg-slate-900/40 text-slate-500 cursor-not-allowed'
            }

            return (
              <button
                key={isoDate}
                type="button"
                disabled={!isBookable}
                onClick={() => onSelectDate(isoDate)}
                aria-pressed={isSelected}
                aria-label={`${dayNum}. ${getMonthLabelCz(month)} – ${isAvailable ? `${info.availableSlotsCount} volných termínů` : badge}`}
                className={`flex h-12 flex-col items-center justify-center rounded-lg border px-1 transition ${tileClass}`}
              >
                <span className="text-xs sm:text-sm leading-none">{dayNum}</span>
                <span
                  className={`mt-1 text-[9px] leading-none truncate max-w-full ${
                    isSelected ? 'text-slate-900 font-bold' : isAvailable ? 'text-emerald-300' : 'text-slate-500'
                  }`}
                >
                  {badge}
                </span>
              </button>
            )
          })}
        </div>
      )}

      <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500/40 border border-emerald-400" />
          Volné termíny
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-500/30 border border-rose-400" />
          Obsazeno
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-slate-900 border border-slate-700" />
          Zavřeno / mimo rozsah
        </span>
      </div>
    </div>
  )
}
