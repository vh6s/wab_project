import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { VenueStatistics } from '../../../types/venue'

interface VenueStatisticsChartsProps {
  statistics: VenueStatistics
}

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const
const SHORT_WEEKDAY_LABELS: Record<number, string> = {
  0: 'Ne',
  1: 'Po',
  2: 'Út',
  3: 'St',
  4: 'Čt',
  5: 'Pá',
  6: 'So',
}

const TOOLTIP_CONTENT_STYLE = {
  backgroundColor: '#0f172a',
  borderColor: '#334155',
  borderRadius: '0.75rem',
  color: '#f8fafc',
  fontSize: '0.8rem',
}

function formatWeekLabel(isoDate: string): string {
  const [, month, day] = isoDate.split('-')
  return `${Number(day)}. ${Number(month)}.`
}

function truncateTitle(title: string, maxLength = 20): string {
  if (title.length <= maxLength) return title
  return `${title.slice(0, maxLength - 1)}…`
}

export function VenueStatisticsCharts({ statistics }: VenueStatisticsChartsProps) {
  const { reservations, games } = statistics

  const trendData = reservations.weeklyTrend.map((point) => ({
    label: formatWeekLabel(point.weekStart),
    reservations: point.reservations,
    guests: point.guests,
  }))
  const hasTrendActivity = trendData.some(
    (point) => point.reservations > 0 || point.guests > 0
  )

  const weekdayMap = new Map(
    reservations.weekdays.map(({ weekday, count }) => [weekday, count])
  )
  const weekdayData = WEEKDAY_ORDER.map((weekday) => ({
    day: SHORT_WEEKDAY_LABELS[weekday] ?? '',
    count: weekdayMap.get(weekday) ?? 0,
  }))
  const hasWeekdayActivity = weekdayData.some(({ count }) => count > 0)

  const hourlyData = [...reservations.startHours]
    .filter(({ count }) => count > 0)
    .sort((left, right) => left.hour - right.hour)
    .map(({ hour, count }) => ({
      hour: `${String(hour).padStart(2, '0')}:00`,
      count,
    }))

  const topGamesData = games
    .filter(({ totalLoans }) => totalLoans > 0)
    .slice(0, 5)
    .map((game) => ({
      gameId: game.gameId,
      shortTitle: truncateTitle(game.title),
      title: game.title,
      totalLoans: game.totalLoans,
      shouldAddCopies: game.shouldAddCopies,
      copyCount: game.copyCount,
    }))

  const recommendedGames = games.filter(({ shouldAddCopies }) => shouldAddCopies)

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
        <header className="mb-3">
          <h3 className="text-sm font-semibold text-white">Týdenní vývoj rezervací a hostů</h3>
          <p className="text-xs text-slate-400">Počet potvrzených rezervací a hostů po týdnech</p>
        </header>
        {!hasTrendActivity ? (
          <p className="py-12 text-center text-sm text-slate-400">
            Za vybrané období nebyly zaznamenány žádné rezervace.
          </p>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} />
                <Area
                  type="monotone"
                  dataKey="guests"
                  name="Hosté"
                  stroke="#38bdf8"
                  fill="#38bdf8"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="reservations"
                  name="Rezervace"
                  stroke="#f59e0b"
                  fill="#f59e0b"
                  fillOpacity={0.28}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
        <header className="mb-3">
          <h3 className="text-sm font-semibold text-white">Rezervace podle dnů v týdnu</h3>
          <p className="text-xs text-slate-400">Rozložení návštěvnosti od pondělí do neděle</p>
        </header>
        {!hasWeekdayActivity ? (
          <p className="py-12 text-center text-sm text-slate-400">
            Zatím nejsou k dispozici data podle dnů v týdnu.
          </p>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekdayData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="day" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} />
                <Bar dataKey="count" name="Rezervace" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
        <header className="mb-3">
          <h3 className="text-sm font-semibold text-white">Nejvytíženější časy začátku</h3>
          <p className="text-xs text-slate-400">Hodiny s největším počtem začínajících rezervací</p>
        </header>
        {hourlyData.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-400">
            Zatím nejsou k dispozici data podle času začátku.
          </p>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlyData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="hour" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} />
                <Bar dataKey="count" name="Rezervace" fill="#38bdf8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
        <header className="mb-3">
          <h3 className="text-sm font-semibold text-white">Nejčastěji vypůjčované hry</h3>
          <p className="text-xs text-slate-400">Top 5 her podle počtu výpůjček ve vybraném období</p>
        </header>
        {topGamesData.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-400">
            Za toto období nebyly zaznamenány žádné výpůjčky.
          </p>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topGamesData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="shortTitle"
                  width={120}
                  tick={{ fill: '#cbd5e1', fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={TOOLTIP_CONTENT_STYLE}
                  labelFormatter={(_, payload) =>
                    String(payload?.[0]?.payload?.title ?? '')
                  }
                />
                <Bar dataKey="totalLoans" name="Výpůjčky" radius={[0, 6, 6, 0]}>
                  {topGamesData.map((entry) => (
                    <Cell
                      key={entry.gameId}
                      fill={entry.shouldAddCopies ? '#fb923c' : '#10b981'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        {recommendedGames.length > 0 && (
          <div className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
            <p className="text-xs font-semibold text-amber-300">
              Doporučené doplnění kopií ({recommendedGames.length})
            </p>
            <p className="mt-1 text-xs text-slate-300">
              {recommendedGames.map((game) => `${game.title} (${game.copyCount}×)`).join(', ')} —
              všechny kopie byly vypůjčeny současně.
            </p>
          </div>
        )}
      </section>
    </div>
  )
}
