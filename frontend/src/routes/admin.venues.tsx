import { useEffect, useState, type FormEvent } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ApiError, api } from '../lib/api'
import type { AdminVenueProfileItem } from '../types/venue'

interface AdminVenueOwner {
  id: string
  email: string
  username: string
  isBanned: boolean
}

export const Route = createFileRoute('/admin/venues')({
  component: AdminVenuesPage,
})

function AdminVenuesPage() {
  const [owners, setOwners] = useState<AdminVenueOwner[]>([])
  const [venues, setVenues] = useState<AdminVenueProfileItem[]>([])
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PUBLISHED' | 'SETUP_REQUIRED'>('ALL')
  const [venueName, setVenueName] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [updatingVenueId, setUpdatingVenueId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const loadData = async () => {
    setIsLoading(true)
    try {
      const [usersRes, venuesRes] = await Promise.all([
        api.get<{ users: AdminVenueOwner[] }>('/admin/users'),
        api.get<{ venueProfiles: AdminVenueProfileItem[] }>('/admin/venues'),
      ])
      setOwners(usersRes.users.filter((u) => !u.isBanned))
      setVenues(venuesRes.venueProfiles)
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Data pro správu heren se nepodařilo načíst.'
      )
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setErrorMessage(null)
    setSuccessMessage(null)
    setIsSubmitting(true)
    try {
      const { venueProfile } = await api.post<{ venueProfile: { name: string } }>('/admin/venues', {
        name: venueName.trim(),
        ownerId,
      })
      setSuccessMessage(`Herna „${venueProfile.name}“ byla založena a předána vlastníkovi k doplnění.`)
      setVenueName('')
      setOwnerId('')
      await loadData()
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Hernu se nepodařilo založit. Zkontrolujte údaje a zkuste to znovu.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleReassignOwner = async (venueId: string, nextOwnerId: string) => {
    setErrorMessage(null)
    setSuccessMessage(null)
    setUpdatingVenueId(venueId)
    try {
      const { venueProfile } = await api.patch<{ venueProfile: AdminVenueProfileItem }>(
        `/admin/venues/${venueId}`,
        { ownerId: nextOwnerId }
      )
      setVenues((cur) => cur.map((v) => (v.id === venueId ? venueProfile : v)))
      setSuccessMessage(`Vlastník herny „${venueProfile.name}“ byl změněn na ${venueProfile.owner.username}.`)
    } catch (error: unknown) {
      setErrorMessage(error instanceof ApiError ? error.message : 'Vlastníka se nepodařilo změnit.')
    } finally {
      setUpdatingVenueId(null)
    }
  }

  const visibleVenues = venues.filter((v) => statusFilter === 'ALL' || v.status === statusFilter)

  return (
    <main className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold text-white">Správa heren a vlastníků</h1>
        <p className="mt-1 text-sm text-slate-400">
          Založte novou hernu nebo spravujte přiřazené vlastníky stávajících heren.
        </p>
      </header>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
          {errorMessage}
        </p>
      )}
      {successMessage && (
        <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {successMessage}
        </p>
      )}

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="grid gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:grid-cols-12 items-end"
      >
        <div className="space-y-1.5 sm:col-span-5">
          <label htmlFor="venue-name" className="block text-sm font-semibold text-slate-200">
            Název nové herny <span className="text-rose-400">*</span>
          </label>
          <input
            id="venue-name"
            required
            minLength={2}
            maxLength={120}
            value={venueName}
            onChange={(event) => setVenueName(event.target.value)}
            placeholder="Např. Herna U Draka"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-5">
          <label htmlFor="venue-owner" className="block text-sm font-semibold text-slate-200">
            Vlastník <span className="text-rose-400">*</span>
          </label>
          <select
            id="venue-owner"
            required
            value={ownerId}
            onChange={(event) => setOwnerId(event.target.value)}
            disabled={isLoading || owners.length === 0}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none disabled:opacity-60"
          >
            <option value="">{isLoading ? 'Načítání uživatelů…' : 'Vyberte vlastníka'}</option>
            {owners.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.username} ({owner.email})
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={isSubmitting || isLoading || !ownerId || venueName.trim().length < 2}
          className="sm:col-span-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? 'Zakládám…' : 'Založit hernu'}
        </button>
      </form>

      <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-white">Přehled všech heren ({visibleVenues.length})</h2>
          <div className="flex gap-1.5">
            {(['ALL', 'PUBLISHED', 'SETUP_REQUIRED'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  statusFilter === status
                    ? 'bg-amber-500 text-slate-950'
                    : 'border border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                {status === 'ALL' ? 'Vše' : status === 'PUBLISHED' ? 'Zveřejněné' : 'Čeká na doplnění'}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <p className="text-sm text-slate-400">Načítání heren…</p>
        ) : visibleVenues.length === 0 ? (
          <p className="text-sm text-slate-400">V této kategorii zatím nejsou žádné herny.</p>
        ) : (
          <ul className="divide-y divide-slate-800">
            {visibleVenues.map((venue) => (
              <li key={venue.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white">{venue.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        venue.status === 'PUBLISHED'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {venue.status === 'PUBLISHED' ? 'Zveřejněná' : 'Čeká na doplnění'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {venue.city || 'Město neuvedeno'} · {venue._count.games} her · {venue._count.tables} stolů ·{' '}
                    {venue._count.employees} v týmu
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs text-slate-400">
                    <span className="sr-only">Vlastník herny {venue.name}</span>
                    <select aria-label={`Změnit vlastníka herny ${venue.name}`} value={venue.ownerId} disabled={updatingVenueId === venue.id} onChange={(e) => void handleReassignOwner(venue.id, e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white">
                      {owners.map((o) => <option key={o.id} value={o.id}>{o.username} ({o.email})</option>)}
                    </select>
                  </label>
                  {venue.status === 'PUBLISHED' && (
                    <Link to="/venues/$venueProfileId" params={{ venueProfileId: venue.id }} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:border-amber-500/50">
                      Profil →
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
