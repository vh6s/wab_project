import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../lib/api'
import type { VenueInvitation, VenueMembership, VenueProfile } from '../../types/venue'
import { StoreIcon } from '../icons'

export function VenueSetupNotifications() {
  const { isAuthenticated, user } = useAuth()
  const [ownedVenues, setOwnedVenues] = useState<VenueProfile[]>([])
  const [memberships, setMemberships] = useState<VenueMembership[]>([])
  const [invitations, setInvitations] = useState<VenueInvitation[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isAuthenticated) {
      setOwnedVenues([])
      setMemberships([])
      setInvitations([])
      setIsOpen(false)
      return
    }

    let isCancelled = false
    const loadVenuesSummary = () => {
      Promise.all([
        api.get<{ venueProfiles: VenueProfile[] }>('/venues/mine'),
        api.get<{ memberships: VenueMembership[] }>('/venues/employees/mine'),
        api.get<{ invitations: VenueInvitation[] }>('/venues/invitations/mine'),
      ])
        .then(([owned, team, pending]) => {
          if (isCancelled) return
          setOwnedVenues(owned.venueProfiles)
          setMemberships(team.memberships)
          setInvitations(pending.invitations)
        })
        .catch(() => {
          // Keep top bar quiet when network temporarily fails.
        })
    }

    window.addEventListener('venue-profile-published', loadVenuesSummary)
    loadVenuesSummary()

    return () => {
      isCancelled = true
      window.removeEventListener('venue-profile-published', loadVenuesSummary)
    }
  }, [isAuthenticated, user?.id])

  useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const totalAccessible = ownedVenues.length + memberships.length + invitations.length
  if (!isAuthenticated || totalAccessible === 0) return null

  const attentionCount =
    ownedVenues.filter((v) => v.status === 'SETUP_REQUIRED').length + invitations.length

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Rychlý přístup ke správě heren"
        aria-expanded={isOpen}
        aria-controls="venue-quick-menu"
        onClick={() => setIsOpen((open) => !open)}
        className="relative inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300"
      >
        <StoreIcon className="h-4 w-4 text-amber-400" />
        <span className="hidden sm:inline">Moje herny</span>
        {attentionCount > 0 && (
          <span
            aria-label={`${attentionCount} čekající akce`}
            className="flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white"
          >
            {attentionCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          id="venue-quick-menu"
          aria-label="Moje herny a týmy"
          className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">Správa heren</h2>
            <Link
              to="/venues/manage"
              onClick={() => setIsOpen(false)}
              className="text-xs font-semibold text-amber-300 hover:text-amber-200"
            >
              Přehled všech →
            </Link>
          </div>

          {invitations.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-100">
              Máte {invitations.length} {invitations.length === 1 ? 'pozvánku' : 'pozvánky'} do týmu herny.{' '}
              <Link
                to="/venues/manage"
                onClick={() => setIsOpen(false)}
                className="font-bold underline text-amber-300"
              >
                Zobrazit
              </Link>
            </div>
          )}

          {ownedVenues.length > 0 && (
            <ul className="space-y-2">
              {ownedVenues.map((venue) => (
                <li key={venue.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-white">{venue.name}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        venue.status === 'PUBLISHED'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {venue.status === 'PUBLISHED' ? 'Veřejná' : 'K doplnění'}
                    </span>
                  </div>
                  <div className="mt-2 flex gap-2">
                    <Link
                      to="/venues/manage/$venueProfileId"
                      params={{ venueProfileId: venue.id }}
                      onClick={() => setIsOpen(false)}
                      className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400"
                    >
                      Otevřít správu
                    </Link>
                    {venue.status === 'PUBLISHED' && (
                      <Link
                        to="/venues/$venueProfileId"
                        params={{ venueProfileId: venue.id }}
                        onClick={() => setIsOpen(false)}
                        className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
                      >
                        Veřejný profil
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {memberships.length > 0 && (
            <div className="space-y-1.5 border-t border-slate-800 pt-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Obsluha v týmu
              </p>
              {memberships.map((m) => (
                <Link
                  key={m.id}
                  to="/venues/manage/$venueProfileId"
                  params={{ venueProfileId: m.venueProfile.id }}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-between rounded-lg bg-slate-950/70 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-500/50 hover:text-amber-300 border border-slate-800"
                >
                  <span className="truncate">{m.venueProfile.name}</span>
                  <span className="text-amber-300">Kalendář →</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
