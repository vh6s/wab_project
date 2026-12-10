import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import type {
  VenueStatistics,
  VenueStatisticsReservationDay,
  VenueStatisticsReservationHour,
} from '../../types/venue'

interface VenueStatisticsPanelProps {
  venueProfileId: string
}

const WEEKDAY_NAMES = [
  'Neděle',
  'Pondělí',
  'Úterý',
  'Středa',
  'Čtvrtek',
  'Pátek',
  'Sobota',
]

function ReservationBar({
  label,
  count,
  maximum,
}: {
  label: string
  count: number
  maximum: number
}) {
  const width = maximum === 0 ? 0 : (count / maximum) * 100
  return (
    <li className="space-y-1">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-slate-300">{label}</span>
        <span className="font-semibold text-white">{count}</span>
      </div>
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-slate-800">
        <div className="h-full rounded-full bg-amber-400" style={{ width: `${width}%` }} />
      </div>
    </li>
  )
}

function getTopItems<T extends VenueStatisticsReservationDay | VenueStatisticsReservationHour>(
  items: T[]
): T[] {
  return items.filter(({ count }) => count > 0).slice(0, 3)
}

function getLoanLabel(count: number): string {
  const pluralForm = new Intl.PluralRules('cs').select(count)
  if (pluralForm === 'one') return 'výpůjčka'
  if (pluralForm === 'few') return 'výpůjčky'
  return 'výpůjček'
}

function ReservationPatterns({
  weekdays,
  startHours,
}: {
  weekdays: VenueStatisticsReservationDay[]
  startHours: VenueStatisticsReservationHour[]
}) {
  const topWeekdays = getTopItems(weekdays)
  const topHours = getTopItems(startHours)
  const maximum = Math.max(
    0,
    ...topWeekdays.map(({ count }) => count),
    ...topHours.map(({ count }) => count)
  )

  if (maximum === 0) {
    return <p className="text-sm text-slate-400">Za posledních 90 dní nebyly zaznamenány žádné rezervace.</p>
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <section>
        <h3 className="mb-3 text-sm font-semibold text-slate-200">Nejčastější dny</h3>
        <ul className="space-y-3">
          {topWeekdays.map(({ weekday, count }) => (
            <ReservationBar
              key={weekday}
              label={WEEKDAY_NAMES[weekday] ?? 'Neznámý den'}
              count={count}
              maximum={maximum}
            />
          ))}
        </ul>
      </section>
      <section>
        <h3 className="mb-3 text-sm font-semibold text-slate-200">Nejvytíženější časy začátku</h3>
        <ul className="space-y-3">
          {topHours.map(({ hour, count }) => (
            <ReservationBar
              key={hour}
              label={`${String(hour).padStart(2, '0')}:00`}
              count={count}
              maximum={maximum}
            />
          ))}
        </ul>
      </section>
    </div>
  )
}

export function VenueStatisticsPanel({ venueProfileId }: VenueStatisticsPanelProps) {
  const [statistics, setStatistics] = useState<VenueStatistics | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [refreshNumber, setRefreshNumber] = useState(0)

  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    setStatistics(null)
    setErrorMessage(null)
    api
      .get<VenueStatistics>(`/venues/${venueProfileId}/statistics`)
      .then((response) => {
        if (!isCancelled) setStatistics(response)
      })
      .catch(() => {
        if (!isCancelled) {
          setErrorMessage('Statistiky se nepodařilo načíst. Zkuste to prosím znovu.')
        }
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [venueProfileId, refreshNumber])

  const topGames = statistics?.games.filter(({ totalLoans }) => totalLoans > 0).slice(0, 5) ?? []
  const recommendedGames = statistics?.games.filter(({ shouldAddCopies }) => shouldAddCopies) ?? []

  return (
    <section className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Statistiky herny</h2>
          <p className="mt-1 text-sm text-slate-400">Přehled za posledních 90 dní, časy jsou místní pro hernu</p>
        </div>
        <button
          type="button"
          disabled={isLoading}
          onClick={() => setRefreshNumber((current) => current + 1)}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:border-amber-500/50 hover:text-amber-300 disabled:opacity-50"
        >
          {isLoading ? 'Načítám…' : 'Obnovit'}
        </button>
      </header>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
          {errorMessage}
        </p>
      )}
      {isLoading && !statistics ? (
        <p className="text-sm text-slate-400">Načítání statistik…</p>
      ) : statistics ? (
        <>
          <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
            <p className="text-sm text-slate-300">
              <span className="text-2xl font-bold text-white">{statistics.reservations.total}</span>
              <span className="ml-2">potvrzených rezervací</span>
            </p>
            <div className="mt-4">
              <ReservationPatterns
                weekdays={statistics.reservations.weekdays}
                startHours={statistics.reservations.startHours}
              />
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <section>
              <h3 className="mb-3 text-sm font-semibold text-slate-200">Nejčastěji vypůjčované hry</h3>
              {topGames.length === 0 ? (
                <p className="text-sm text-slate-400">Za toto období nebyly zaznamenány žádné výpůjčky.</p>
              ) : (
                <ol className="space-y-2">
                  {topGames.map((game) => (
                    <li key={game.gameId} className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-slate-300">{game.title}</span>
                      <span className="shrink-0 text-white">
                        {game.totalLoans} {getLoanLabel(game.totalLoans)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section>
              <h3 className="mb-3 text-sm font-semibold text-slate-200">Doporučené doplnění kopií</h3>
              {recommendedGames.length === 0 ? (
                <p className="text-sm text-slate-400">Zatím není důvod doporučit další kopie.</p>
              ) : (
                <ul className="space-y-3">
                  {recommendedGames.map((game) => (
                    <li key={game.gameId} className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
                      <p className="font-semibold text-white">{game.title}</p>
                      <p className="mt-1 text-xs text-slate-300">
                        Všechny současné kopie ({game.copyCount}) byly vypůjčeny současně.
                        Zvažte pořízení další.
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      ) : null}
    </section>
  )
}
