import { createFileRoute } from '@tanstack/react-router'
import { VenueProfileEditor } from '../components/venues/VenueProfileEditor'
import { useAuth } from '../context/AuthContext'

export const Route = createFileRoute('/venues/manage/$venueProfileId')({
  component: EditVenueProfilePage,
})

function EditVenueProfilePage() {
  const { venueProfileId } = Route.useParams()
  const { isAuthenticated, isLoading, login } = useAuth()

  if (isLoading) {
    return <p className="py-12 text-center text-sm text-slate-400">Ověřování přihlášení…</p>
  }

  if (!isAuthenticated) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-white">Úprava profilu herny</h1>
        <p className="mt-2 text-sm text-slate-400">Pro úpravu profilu se prosím přihlaste.</p>
        <button type="button" onClick={() => void login()} className="mt-5 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400">
          Přihlásit se
        </button>
      </main>
    )
  }

  return <VenueProfileEditor venueProfileId={venueProfileId} />
}
