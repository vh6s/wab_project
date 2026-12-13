import { Link } from '@tanstack/react-router'
import type { VenueGameLoan, VenueReservation } from '../../types/venue'
import { StoreIcon } from '../icons'

interface ProfileVenueActivityCardProps {
  reservations: VenueReservation[]
  loans: VenueGameLoan[]
}

function formatDateTime(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(value))
}

function formatDate(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    dateStyle: 'medium',
    timeZone,
  }).format(new Date(value))
}

export function ProfileVenueActivityCard({
  reservations,
  loans,
}: ProfileVenueActivityCardProps) {
  const now = Date.now()

  return (
    <section
      aria-labelledby="profile-venue-activity-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <StoreIcon aria-hidden="true" className="h-5 w-5 text-amber-400" />
          <h2 id="profile-venue-activity-heading" className="text-lg font-bold text-white">
            Rezervace a výpůjčky v hernách
          </h2>
        </div>
        <Link to="/venues/loans" className="text-xs font-semibold text-amber-400 hover:text-amber-300">
          Všechny rezervace a výpůjčky →
        </Link>
      </div>

      {reservations.length === 0 && loans.length === 0 ? (
        <p className="text-sm text-slate-400">
          Momentálně nemáte žádné nadcházející rezervace stolů ani vypůjčené hry z heren.{' '}
          <Link to="/venues" className="font-semibold text-amber-400 hover:text-amber-300">
            Prohlédnout herny →
          </Link>
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Nadcházející rezervace ({reservations.length})
            </h3>
            {reservations.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-4 text-xs text-slate-400">
                Žádné nadcházející rezervace stolů.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {reservations.map((reservation) => (
                  <li key={reservation.id}>
                    <Link
                      to="/venues/$venueProfileId"
                      params={{ venueProfileId: reservation.table.venueProfile.id }}
                      className="block rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 transition-colors hover:border-amber-500/50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-white">
                          {reservation.table.venueProfile.name}
                        </span>
                        <span className="shrink-0 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                          {reservation.table.name}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300">
                        {formatDateTime(reservation.startAt, reservation.table.venueProfile.timeZone)} ·{' '}
                        {reservation.partySize}{' '}
                        {reservation.partySize === 1
                          ? 'hráč'
                          : reservation.partySize <= 4
                            ? 'hráči'
                            : 'hráčů'}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Aktuálně vypůjčené hry ({loans.length})
            </h3>
            {loans.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-4 text-xs text-slate-400">
                Momentálně nemáte vypůjčenou žádnou hru.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {loans.map((loan) => {
                  const isOverdue = new Date(loan.dueAt).getTime() < now
                  return (
                    <li key={loan.id}>
                      <Link
                        to="/venues/$venueProfileId"
                        params={{ venueProfileId: loan.venueProfile.id }}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 transition-colors hover:border-amber-500/50"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-white">{loan.game.title}</p>
                          <p className="mt-0.5 truncate text-xs text-slate-400">
                            {loan.venueProfile.name}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                            isOverdue
                              ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                              : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                          }`}
                        >
                          {isOverdue ? 'Po termínu: ' : 'Vrátit do '}
                          {formatDate(loan.dueAt, loan.venueProfile.timeZone)}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
