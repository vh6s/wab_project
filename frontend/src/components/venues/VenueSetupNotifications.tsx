import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../lib/api'
import type { VenueProfile } from '../../types/venue'
import { BellIcon } from '../icons'

export function VenueSetupNotifications() {
  const { isAuthenticated, user } = useAuth()
  const [setupProfiles, setSetupProfiles] = useState<VenueProfile[]>([])
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isAuthenticated) {
      setSetupProfiles([])
      setErrorMessage(null)
      setIsOpen(false)
      return
    }

    let isCancelled = false
    const loadOwnedVenues = () => {
      api
        .get<{ venueProfiles: VenueProfile[] }>('/venues/mine')
        .then(({ venueProfiles }) => {
          if (!isCancelled) {
            const pendingProfiles = venueProfiles.filter(
              (venueProfile) => venueProfile.status === 'SETUP_REQUIRED'
            )
            setSetupProfiles(pendingProfiles)
            if (pendingProfiles.length === 0) setIsOpen(false)
            setErrorMessage(null)
          }
        })
        .catch(() => {
          if (!isCancelled) {
            setErrorMessage('Oznámení o vašich hernách se nepodařilo načíst. Zkuste obnovit stránku.')
          }
        })
    }

    const handleVenueProfilePublished = () => loadOwnedVenues()
    window.addEventListener('venue-profile-published', handleVenueProfilePublished)
    loadOwnedVenues()

    return () => {
      isCancelled = true
      window.removeEventListener('venue-profile-published', handleVenueProfilePublished)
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

  if (!isAuthenticated || (!errorMessage && setupProfiles.length === 0)) return null

  return (
    <div ref={containerRef} className="relative">
      {setupProfiles.length > 0 && (
        <button
          type="button"
          aria-label={`Oznámení: ${setupProfiles.length} ${setupProfiles.length === 1 ? 'herna čeká' : 'herny čekají'} na doplnění`}
          aria-expanded={isOpen}
          aria-controls="venue-setup-notifications"
          onClick={() => setIsOpen((open) => !open)}
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-300 transition hover:bg-slate-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          <BellIcon className="h-5 w-5" />
          <span aria-hidden="true" className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-slate-950" />
        </button>
      )}

      {isOpen && setupProfiles.length > 0 && (
        <section
          id="venue-setup-notifications"
          aria-label="Oznámení o profilech heren"
          aria-live="polite"
          className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-amber-500/30 bg-slate-900 p-4 shadow-xl shadow-black/30"
        >
          <h2 className="mb-3 text-sm font-bold text-white">Oznámení</h2>
          {errorMessage && (
            <p role="alert" className="mb-3 text-sm text-rose-300">
              {errorMessage}
            </p>
          )}
          <ul className="space-y-3">
            {setupProfiles.map((venueProfile) => (
              <li key={venueProfile.id} className="border-t border-slate-800 pt-3 first:border-0 first:pt-0">
                <p className="text-sm text-amber-100">
                  Byli jste určeni jako vlastník herny <strong>{venueProfile.name}</strong>. Doplňte její
                  profil a zveřejněte ji.
                </p>
                <div className="mt-3 flex justify-end">
                  <Link
                    to="/venues/manage/$venueProfileId"
                    params={{ venueProfileId: venueProfile.id }}
                    onClick={() => setIsOpen(false)}
                    className="inline-flex rounded-full bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400"
                  >
                    Doplnit profil
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {errorMessage && setupProfiles.length === 0 && (
        <p
          role="alert"
          className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-rose-500/30 bg-slate-900 p-4 text-sm text-rose-300 shadow-xl shadow-black/30"
        >
          {errorMessage}
        </p>
      )}
    </div>
  )
}
