import type { VenueStatistics } from '../../../types/venue'

interface VenueKpiGridProps {
  statistics: VenueStatistics
}

interface KpiCardItem {
  label: string
  value: string
  detail: string
  tone?: 'default' | 'warning' | 'positive'
}

export function VenueKpiGrid({ statistics }: VenueKpiGridProps) {
  const { reservations, loans, games } = statistics
  const recommendedCount = games.filter(({ shouldAddCopies }) => shouldAddCopies).length

  const cards: KpiCardItem[] = [
    {
      label: 'Potvrzené rezervace',
      value: String(reservations.confirmed),
      detail:
        reservations.cancelled > 0
          ? `Míra zrušení: ${reservations.cancellationRate} % (${reservations.cancelled})`
          : 'Žádné zrušené rezervace',
    },
    {
      label: 'Celkem hostů',
      value: String(reservations.totalGuests),
      detail:
        reservations.confirmed > 0
          ? `Průměr ${reservations.averagePartySize} hostů na rezervaci`
          : 'Zatím bez potvrzených rezervací',
    },
    {
      label: 'Vytíženost míst',
      value: `${reservations.seatUtilizationRate} %`,
      detail: 'Obsazenost kapacity rezervovaných stolů',
    },
    {
      label: 'Věrní zákazníci',
      value: `${reservations.repeatCustomerRate} %`,
      detail:
        reservations.uniqueCustomers > 0
          ? `${reservations.repeatCustomers} z ${reservations.uniqueCustomers} unikátních hostů`
          : 'Zatím bez opakovaných návštěv',
    },
    {
      label: 'Výpůjčky her',
      value: String(loans.total),
      detail: `Aktuálně vypůjčeno: ${loans.active}`,
    },
    {
      label: 'Výpůjčky po termínu',
      value: String(loans.overdue),
      detail: loans.overdue > 0 ? 'Vyžadují připomenutí vrácení' : 'Všechny aktivní výpůjčky v termínu',
      tone: loans.overdue > 0 ? 'warning' : 'positive',
    },
    {
      label: 'Včasnost vrácení',
      value: loans.onTimeReturnRate === null ? '—' : `${loans.onTimeReturnRate} %`,
      detail:
        loans.returned > 0
          ? `Z ${loans.returned} vrácených výpůjček`
          : 'V tomto období zatím bez vrácení',
    },
    {
      label: 'Doplnění / Nevyužité',
      value: `${recommendedCount} / ${loans.unusedGamesCount}`,
      detail: 'Doporučit kopii · bez výpůjčky',
      tone: recommendedCount > 0 ? 'warning' : 'default',
    },
  ]

  return (
    <section aria-label="Klíčové ukazatele herny" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((card) => (
        <article
          key={card.label}
          className="rounded-xl border border-slate-800 bg-slate-950/50 p-3.5"
        >
          <p className="text-xs font-medium text-slate-400">{card.label}</p>
          <p
            className={`mt-1.5 text-2xl font-bold ${
              card.tone === 'warning'
                ? 'text-amber-300'
                : card.tone === 'positive'
                  ? 'text-emerald-300'
                  : 'text-white'
            }`}
          >
            {card.value}
          </p>
          <p className="mt-1 text-xs text-slate-400">{card.detail}</p>
        </article>
      ))}
    </section>
  )
}
