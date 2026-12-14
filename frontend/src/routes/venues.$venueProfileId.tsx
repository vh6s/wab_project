import { useEffect, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ApiError, api } from '../lib/api'
import { getVenueOpenStatus } from '../lib/venue-geo'
import { VenueAvailabilityCalendar } from '../components/venues/VenueAvailabilityCalendar'
import { VenueDetailSidebarInfo } from '../components/venues/VenueDetailSidebarInfo'
import { VenueGamesSection } from '../components/venues/VenueGamesSection'
import { MapPinIcon } from '../components/venues/VenueIcons'
import type { VenueProfile, VenueViewerAccess } from '../types/venue'

export const Route = createFileRoute('/venues/$venueProfileId')({
  component: VenueDetailsPage,
})

function VenueDetailsPage() {
  const { venueProfileId } = Route.useParams()
  const [venue, setVenue] = useState<VenueProfile | null>(null)
  const [viewerAccess, setViewerAccess] = useState<VenueViewerAccess>({ canManage: false, role: null })
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleGameBorrowed = (gameId: string) => {
    setVenue((current) =>
      current
        ? {
            ...current,
            games: current.games.map((venueGame) =>
              venueGame.gameId === gameId
                ? { ...venueGame, availableCopies: Math.max(0, (venueGame.availableCopies ?? 0) - 1) }
                : venueGame
            ),
          }
        : current
    )
  }

  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    api
      .get<{ venueProfile: VenueProfile; viewerAccess?: VenueViewerAccess }>(`/venues/${venueProfileId}`)
      .then(({ venueProfile, viewerAccess: access }) => {
        if (!isCancelled) {
          setVenue(venueProfile)
          setViewerAccess(access ?? { canManage: false, role: null })
        }
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setErrorMessage(
            error instanceof ApiError && error.status === 404
              ? 'Tuto hernu se nepodařilo najít.'
              : 'Profil herny se nepodařilo načíst. Zkuste to prosím znovu.'
          )
        }
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })
    return () => {
      isCancelled = true
    }
  }, [venueProfileId])

  if (isLoading) {
    return <p className="py-12 text-center text-sm text-slate-400">Načítání profilu herny…</p>
  }

  if (!venue) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 text-center">
        <p role="alert" className="text-sm text-slate-300">{errorMessage}</p>
        <Link to="/venues" className="mt-4 inline-block text-sm text-amber-400 hover:text-amber-300">
          Zpět na přehled heren
        </Link>
      </main>
    )
  }

  const openStatus = getVenueOpenStatus(venue.openingHours, venue.timeZone)
  const totalSeats = (venue.tables ?? []).reduce((sum, t) => sum + t.capacity, 0)

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/venues" className="text-sm text-slate-400 hover:text-amber-400">
          ← Zpět na přehled heren
        </Link>
        {viewerAccess.canManage && (
          <Link
            to="/venues/manage/$venueProfileId"
            params={{ venueProfileId: venue.id }}
            className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25"
          >
            Spravovat tuto hernu ({viewerAccess.role === 'OWNER' ? 'Vlastník' : 'Obsluha'}) →
          </Link>
        )}
      </div>

      <header className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-amber-300">{venue.city}</span>
          {openStatus.tone !== 'unknown' && (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                openStatus.tone === 'open'
                  ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-800 text-slate-300'
              }`}
            >
              {openStatus.label}
            </span>
          )}
          {(venue.tables?.length ?? 0) > 0 && (
            <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 text-xs text-slate-300">
              {venue.tables!.length} stolů · {totalSeats} míst
            </span>
          )}
        </div>

        <h1 className="mt-2 text-3xl font-extrabold text-white">{venue.name}</h1>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-300">
          <MapPinIcon className="h-4 w-4 text-amber-400" />
          {[venue.address, venue.city].filter(Boolean).join(', ')}
        </p>

        {venue.description && (
          <p className="mt-4 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-slate-300">
            {venue.description}
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-300">
          {venue.contactEmail && <a href={`mailto:${venue.contactEmail}`} className="text-amber-300 hover:text-amber-200">{venue.contactEmail}</a>}
          {venue.phone && <a href={`tel:${venue.phone}`} className="text-amber-300 hover:text-amber-200">{venue.phone}</a>}
          {venue.website && <a href={venue.website} target="_blank" rel="noreferrer" className="text-amber-300 hover:text-amber-200">Webové stránky</a>}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8">
          <VenueAvailabilityCalendar
            key={venue.id}
            venueProfileId={venue.id}
            timeZone={venue.timeZone}
            hasTables={(venue.tables?.length ?? 0) > 0}
          />
        </div>

        <div className="lg:col-span-4">
          <VenueDetailSidebarInfo venue={venue} />
        </div>
      </div>

      <VenueGamesSection
        key={`games-${venue.id}`}
        venueId={venue.id}
        games={venue.games}
        timeZone={venue.timeZone}
        onGameBorrowed={handleGameBorrowed}
      />
    </main>
  )
}
