import { useEffect, useState, type FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { ApiError, api } from '../lib/api'
import type { VenueProfile } from '../types/venue'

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
  const [venueName, setVenueName] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    let isCancelled = false
    api
      .get<{ users: AdminVenueOwner[] }>('/admin/users')
      .then(({ users }) => {
        if (!isCancelled) setOwners(users.filter((user) => !user.isBanned))
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setErrorMessage(
            error instanceof ApiError
              ? error.message
              : 'Uživatele se nepodařilo načíst. Zkuste to prosím znovu.'
          )
        }
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setErrorMessage(null)
    setSuccessMessage(null)
    setIsSubmitting(true)

    try {
      const { venueProfile } = await api.post<{ venueProfile: VenueProfile }>('/admin/venues', {
        name: venueName.trim(),
        ownerId,
      })
      setSuccessMessage(`Herna „${venueProfile.name}“ byla založena a předána vlastníkovi k doplnění.`)
      setVenueName('')
      setOwnerId('')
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

  return (
    <main className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold text-white">Založit profil herny</h1>
        <p className="mt-1 text-sm text-slate-400">
          Zadejte název herny a určete vlastníka. Profil se zatím veřejně nezobrazí.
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
        className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6"
      >
        <div className="space-y-1.5">
          <label htmlFor="venue-name" className="block text-sm font-semibold text-slate-200">
            Název herny <span className="text-rose-400">*</span>
          </label>
          <input
            id="venue-name"
            required
            minLength={2}
            maxLength={120}
            value={venueName}
            onChange={(event) => setVenueName(event.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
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
            <option value="">
              {isLoading ? 'Načítání uživatelů…' : 'Vyberte vlastníka'}
            </option>
            {owners.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.username} ({owner.email})
              </option>
            ))}
          </select>
          {!isLoading && owners.length === 0 && !errorMessage && (
            <p className="text-xs text-slate-400">Momentálně není k dispozici žádný aktivní uživatel.</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || isLoading || !ownerId || venueName.trim().length < 2}
          className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? 'Zakládám…' : 'Založit profil herny'}
        </button>
      </form>
    </main>
  )
}
