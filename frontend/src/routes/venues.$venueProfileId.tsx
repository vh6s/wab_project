import { useEffect, useMemo, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ApiError, api } from '../lib/api'
import { getVenueOpenStatus } from '../lib/venue-geo'
import { VenueAvailabilityCalendar } from '../components/venues/VenueAvailabilityCalendar'
import { VenueDetailSidebarInfo } from '../components/venues/VenueDetailSidebarInfo'
import { VenueGameBorrowButton } from '../components/venues/VenueGameBorrowButton'
import { MapPinIcon } from '../components/venues/VenueIcons'
import type { VenueProfile, VenueViewerAccess } from '../types/venue'

export const Route = createFileRoute('/venues/$venueProfileId')({
  component: VenueDetailsPage,
})

function VenueDetailsPage() {
  const { venueProfileId } = Route.useParams()
  const [venue, setVenue] = useState<VenueProfile | null>(null)
  const [viewerAccess, setViewerAccess] = useState<VenueViewerAccess>({ canManage: false, role: null })
  const [gameQuery, setGameQuery] = useState('')
  const [gameFilter, setGameFilter] = useState<'all' | 'play' | 'rent'>('all')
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

  const filteredGames = useMemo(() => {
    if (!venue) return []
    const q = gameQuery.trim().toLowerCase()
    return venue.games.filter((item) => {
      if (gameFilter === 'play' && !item.availableToPlay) return false
      if (gameFilter === 'rent' && !item.availableToRent) return false
      if (q && !item.game.title.toLowerCase().includes(q)) return false
      return true
    })
  }, [venue, gameQuery, gameFilter])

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
        <div className="lg:col-span-8 space-y-6">
          <VenueAvailabilityCalendar
            key={venue.id}
            venueProfileId={venue.id}
            timeZone={venue.timeZone}
            hasTables={(venue.tables?.length ?? 0) > 0}
          />

          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-white">Hry v nabídce ({venue.games.length})</h2>
                <p className="mt-1 text-sm text-slate-400">Ověřte si, které hry si můžete zahrát nebo zapůjčit.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="search"
                  value={gameQuery}
                  onChange={(e) => setGameQuery(e.target.value)}
                  placeholder="Najít hru…"
                  aria-label="Hledat hru v herně"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
                {(['all', 'play', 'rent'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setGameFilter(mode)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      gameFilter === mode
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-slate-700 bg-slate-900 text-slate-300'
                    }`}
                  >
                    {mode === 'all' ? 'Vše' : mode === 'play' ? 'Na hraní' : 'K půjčení'}
                  </button>
                ))}
              </div>
            </div>

            {filteredGames.length === 0 ? (
              <p className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-sm text-slate-400">
                Žádná hra neodpovídá vašemu výběru.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {filteredGames.map((item) => (
                  <article key={item.gameId} className="flex gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                    {item.game.imageUrl ? (
                      <img src={item.game.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <div aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-lg font-bold text-amber-300">
                        {item.game.title.slice(0, 1)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-semibold text-white">{item.game.title}</h3>
                      <p className="mt-1 text-xs text-slate-400">{item.game.category || 'Desková hra'}</p>
                      <ul className="mt-2 flex flex-wrap gap-2 text-xs text-emerald-300">
                        {item.availableToPlay && <li>Na místě</li>}
                        {item.availableToRent && <li>Půjčení domů</li>}
                      </ul>
                      {item.availableToRent && (
                        <VenueGameBorrowButton
                          venueProfileId={venue.id}
                          gameId={item.gameId}
                          availableCopies={item.availableCopies ?? 0}
                          timeZone={venue.timeZone}
                          onBorrowed={() => handleGameBorrowed(item.gameId)}
                        />
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="lg:col-span-4">
          <VenueDetailSidebarInfo venue={venue} />
        </div>
      </div>
    </main>
  )
}
