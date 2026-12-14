interface PaginationProps {
  currentPage: number
  totalPages: number
  totalItems: number
  pageSize: number
  onPageChange: (page: number) => void
  ariaLabel?: string
}

export function Pagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  ariaLabel = 'Stránkování',
}: PaginationProps) {
  if (totalPages <= 1) return null

  const safePage = Math.min(Math.max(1, currentPage), totalPages)
  const rangeStart = (safePage - 1) * pageSize + 1
  const rangeEnd = Math.min(totalItems, safePage * pageSize)

  return (
    <nav
      aria-label={ariaLabel}
      className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3"
    >
      <span className="text-xs font-medium text-slate-400">
        Zobrazeno{' '}
        <strong className="font-semibold text-white">
          {rangeStart.toLocaleString('cs-CZ')}–{rangeEnd.toLocaleString('cs-CZ')}
        </strong>{' '}
        z{' '}
        <strong className="font-semibold text-white">
          {totalItems.toLocaleString('cs-CZ')}
        </strong>{' '}
        <span className="text-slate-500">
          (strana {safePage.toLocaleString('cs-CZ')} z {totalPages.toLocaleString('cs-CZ')})
        </span>
      </span>

      <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs font-semibold">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(1)}
          title="První strana"
          className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-slate-400 hover:border-slate-700 hover:text-white disabled:pointer-events-none disabled:opacity-35 transition-colors"
        >
          « První
        </button>

        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          title="Předchozí strana"
          className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-slate-200 hover:border-slate-700 hover:text-white disabled:pointer-events-none disabled:opacity-35 transition-colors"
        >
          ‹ Předchozí
        </button>

        <div className="mx-0.5 flex items-center gap-1">
          {[-2, -1, 0, 1, 2].map((delta) => {
            const targetPage = safePage + delta
            if (targetPage < 1 || targetPage > totalPages) return null
            const isCurrent = delta === 0

            return (
              <button
                key={targetPage}
                type="button"
                aria-current={isCurrent ? 'page' : undefined}
                onClick={() => onPageChange(targetPage)}
                className={`h-8 min-w-[32px] rounded-lg px-2 text-xs font-bold transition-colors ${
                  isCurrent
                    ? 'bg-amber-500 text-slate-950'
                    : 'border border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                {targetPage.toLocaleString('cs-CZ')}
              </button>
            )
          })}
        </div>

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          title="Další strana"
          className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-slate-200 hover:border-slate-700 hover:text-white disabled:pointer-events-none disabled:opacity-35 transition-colors"
        >
          Další ›
        </button>

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(totalPages)}
          title="Poslední strana"
          className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-slate-400 hover:border-slate-700 hover:text-white disabled:pointer-events-none disabled:opacity-35 transition-colors"
        >
          Poslední »
        </button>
      </div>
    </nav>
  )
}
