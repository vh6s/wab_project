import { useEffect, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { ApiError, api } from '../lib/api'
import { VenueReservationsList } from '../components/venues/VenueReservationsList'
import type { VenueInvitation, VenueMembership, VenueProfile } from '../types/venue'

export const Route = createFileRoute('/venues/manage/')({
  component: ManageVenuesPage,
})

function ManageVenuesPage() {
  const { isAuthenticated, isLoading: isAuthLoading, login } = useAuth()
  const [venueProfiles, setVenueProfiles] = useState<VenueProfile[]>([])
  const [invitations, setInvitations] = useState<VenueInvitation[]>([])
  const [memberships, setMemberships] = useState<VenueMembership[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [acceptingInvitationId, setAcceptingInvitationId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!isAuthenticated) {
      setIsLoading(false)
      return
    }
    let isCancelled = false
    Promise.all([
      api.get<{ venueProfiles: VenueProfile[] }>('/venues/mine'),
      api.get<{ invitations: VenueInvitation[] }>('/venues/invitations/mine'),
      api.get<{ memberships: VenueMembership[] }>('/venues/employees/mine'),
    ])
      .then(([profiles, pendingInvitations, activeMemberships]) => {
        if (isCancelled) return
        setVenueProfiles(profiles.venueProfiles)
        setInvitations(pendingInvitations.invitations)
        setMemberships(activeMemberships.memberships)
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setErrorMessage(
            error instanceof ApiError
              ? error.message
              : 'Informace o vašich hernách se nepodařilo načíst. Zkuste to prosím znovu.'
          )
        }
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })
    return () => {
      isCancelled = true
    }
  }, [isAuthenticated])

  const handleAcceptInvitation = async (venueProfileId: string) => {
    setErrorMessage(null)
    setAcceptingInvitationId(venueProfileId)
    try {
      await api.post(`/venues/invitations/${venueProfileId}/accept`, {})
      const [pendingInvitations, activeMemberships] = await Promise.all([
        api.get<{ invitations: VenueInvitation[] }>('/venues/invitations/mine'),
        api.get<{ memberships: VenueMembership[] }>('/venues/employees/mine'),
      ])
      setInvitations(pendingInvitations.invitations)
      setMemberships(activeMemberships.memberships)
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Pozvánku se nepodařilo přijmout. Zkuste to prosím znovu.'
      )
    } finally {
      setAcceptingInvitationId(null)
    }
  }

  if (isAuthLoading) {
    return <p className="py-12 text-center text-sm text-slate-400">Ověřování přihlášení…</p>
  }

  if (!isAuthenticated) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-white">Správa heren</h1>
        <p className="mt-2 text-sm text-slate-400">Pro správu profilu herny se prosím přihlaste.</p>
        <button type="button" onClick={() => void login()} className="mt-5 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400">
          Přihlásit se
        </button>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-3xl font-extrabold text-white">Moje herny</h1>
        <p className="mt-1 text-sm text-slate-400">Doplňte profily a spravujte jejich veřejné informace.</p>
      </header>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          {errorMessage}
        </p>
      )}
      {isLoading ? (
        <p className="py-8 text-center text-sm text-slate-400">Načítání vašich heren…</p>
      ) : venueProfiles.length === 0 ? (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
          <h2 className="text-lg font-bold text-white">Zatím nemáte přiřazenou hernu</h2>
          <p className="mt-2 text-sm text-slate-400">
            Pokud spravujete hernu, požádejte administrátora o založení jejího profilu.
          </p>
        </section>
      ) : (
        <section aria-label="Profily vašich heren" className="grid gap-4 sm:grid-cols-2">
          {venueProfiles.map((venue) => (
            <article key={venue.id} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-white">{venue.name}</h2>
                  <p className="mt-1 text-sm text-slate-400">{venue.city || 'Místo zatím není doplněno'}</p>
                </div>
                <span className="shrink-0 rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300">
                  {venue.status === 'PUBLISHED' ? 'Zveřejněná' : 'Čeká na doplnění'}
                </span>
              </div>
              <Link
                to="/venues/manage/$venueProfileId"
                params={{ venueProfileId: venue.id }}
                className="mt-5 inline-flex rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
              >
                Upravit profil
              </Link>
            </article>
          ))}
        </section>
      )}

      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <h2 className="text-xl font-bold text-white">Pozvánky do týmů</h2>
        {invitations.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">Nemáte žádné čekající pozvánky.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-800">
            {invitations.map((invitation) => (
              <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-semibold text-white">{invitation.venueProfile.name}</p>
                  <p className="text-sm text-slate-400">Byli jste pozváni do týmu této herny.</p>
                </div>
                <button
                  type="button"
                  disabled={acceptingInvitationId === invitation.venueProfile.id}
                  onClick={() => void handleAcceptInvitation(invitation.venueProfile.id)}
                  className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {acceptingInvitationId === invitation.venueProfile.id ? 'Přijímám…' : 'Přijmout pozvánku'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <h2 className="text-xl font-bold text-white">Herny, jejichž jste členem týmu</h2>
        {memberships.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">Zatím nejste členem týmu žádné herny.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-800">
            {memberships.map((membership) => (
              <li key={membership.id} className="py-3">
                <p className="font-semibold text-white">{membership.venueProfile.name}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <VenueReservationsList />
    </main>
  )
}
