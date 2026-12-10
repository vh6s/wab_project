import { useEffect, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ApiError, api } from '../lib/api'
import { VenueBookingForm } from '../components/venues/VenueBookingForm'
import { VenueGameBorrowButton } from '../components/venues/VenueGameBorrowButton'
import type { VenueProfile } from '../types/venue'

export const Route = createFileRoute('/venues/$venueProfileId')({
  component: VenueDetailsPage,
})

function VenueDetailsPage() {
  const { venueProfileId } = Route.useParams()
  const [venue, setVenue] = useState<VenueProfile | null>(null)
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
    api
      .get<{ venueProfile: VenueProfile }>(`/venues/${venueProfileId}`)
      .then(({ venueProfile }) => {
        if (!isCancelled) setVenue(venueProfile)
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

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <Link to="/venues" className="text-sm text-slate-400 hover:text-amber-400">
        ← Zpět na přehled heren
      </Link>
      <header className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
        <p className="text-sm font-semibold text-amber-300">{venue.city}</p>
        <h1 className="mt-2 text-3xl font-extrabold text-white">{venue.name}</h1>
        <p className="mt-3 text-slate-300">{venue.address}</p>
        {venue.description && <p className="mt-5 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-slate-300">{venue.description}</p>}
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-300">
          {venue.contactEmail && <a href={`mailto:${venue.contactEmail}`} className="text-amber-300 hover:text-amber-200">{venue.contactEmail}</a>}
          {venue.phone && <a href={`tel:${venue.phone}`} className="text-amber-300 hover:text-amber-200">{venue.phone}</a>}
          {venue.website && <a href={venue.website} target="_blank" rel="noreferrer" className="text-amber-300 hover:text-amber-200">Webové stránky</a>}
        </div>
      </header>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-white">Hry v nabídce</h2>
          <p className="mt-1 text-sm text-slate-400">Ověřte si, které hry si můžete zahrát nebo zapůjčit.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {venue.games.map((item) => (
            <article key={item.gameId} className="flex gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              {item.game.imageUrl ? (
                <img src={item.game.imageUrl} alt="" className="h-16 w-16 rounded-lg object-cover" />
              ) : (
                <div aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-lg font-bold text-amber-300">
                  {item.game.title.slice(0, 1)}
                </div>
              )}
              <div>
                <h3 className="font-semibold text-white">{item.game.title}</h3>
                <p className="mt-1 text-xs text-slate-400">{item.game.category || 'Desková hra'}</p>
                <ul className="mt-2 flex flex-wrap gap-2 text-xs text-emerald-300">
                  {item.availableToPlay && <li>Možnost hraní na místě</li>}
                  {item.availableToRent && <li>Možnost zapůjčení</li>}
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
      </section>

      <VenueBookingForm key={venue.id} venueProfileId={venue.id} timeZone={venue.timeZone} />
    </main>
  )
}
