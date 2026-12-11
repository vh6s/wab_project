import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import type { VenueStatistics, VenueStatisticsWindowDays } from '../../types/venue'
import { VenueKpiGrid } from './statistics/VenueKpiGrid'
import { VenueStatisticsCharts } from './statistics/VenueStatisticsCharts'

interface VenueStatisticsPanelProps {
  venueProfileId: string
}

const PERIOD_OPTIONS: Array<{ days: VenueStatisticsWindowDays; label: string }> = [
  { days: 30, label: '30 dní' },
  { days: 90, label: '90 dní' },
  { days: 365, label: '365 dní' },
]

export function VenueStatisticsPanel({ venueProfileId }: VenueStatisticsPanelProps) {
  const [days, setDays] = useState<VenueStatisticsWindowDays>(90)
  const [statistics, setStatistics] = useState<VenueStatistics | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [refreshNumber, setRefreshNumber] = useState(0)

  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    setErrorMessage(null)
    api
      .get<VenueStatistics>(`/venues/${venueProfileId}/statistics`, { days })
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
  }, [venueProfileId, days, refreshNumber])

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Statistiky herny</h2>
          <p className="mt-1 text-sm text-slate-400">
            Přehled za posledních {days} dní, časy jsou místní pro hernu
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Období statistik"
            className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5"
          >
            {PERIOD_OPTIONS.map((option) => {
              const isSelected = option.days === days
              return (
                <button
                  key={option.days}
                  type="button"
                  aria-pressed={isSelected}
                  disabled={isLoading}
                  onClick={() => setDays(option.days)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  } disabled:opacity-60`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => setRefreshNumber((current) => current + 1)}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:border-amber-500/50 hover:text-amber-300 disabled:opacity-50"
          >
            {isLoading ? 'Načítám…' : 'Obnovit'}
          </button>
        </div>
      </header>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
          {errorMessage}
        </p>
      )}

      {isLoading && !statistics ? (
        <p className="py-8 text-center text-sm text-slate-400">Načítání statistik…</p>
      ) : statistics ? (
        <div className={`space-y-5 transition-opacity ${isLoading ? 'opacity-60' : 'opacity-100'}`}>
          <VenueKpiGrid statistics={statistics} />
          <VenueStatisticsCharts statistics={statistics} />
        </div>
      ) : null}
    </section>
  )
}
