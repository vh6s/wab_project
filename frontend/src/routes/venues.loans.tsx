import { createFileRoute, Link } from '@tanstack/react-router'
import { VenueGameLoansList } from '../components/venues/VenueGameLoansList'
import { VenueReservationsList } from '../components/venues/VenueReservationsList'
import { useAuth } from '../context/AuthContext'

export const Route = createFileRoute('/venues/loans')({
  component: MyVenueGameLoansPage,
})

function MyVenueGameLoansPage() {
  const { isAuthenticated, isLoading, login } = useAuth()

  if (isLoading) {
    return <p className="py-12 text-center text-sm text-slate-400">Ověřování přihlášení…</p>
  }

  if (!isAuthenticated) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-white">Moje rezervace a výpůjčky</h1>
        <p className="mt-2 text-sm text-slate-400">Pro zobrazení rezervací a výpůjček se prosím přihlaste.</p>
        <button
          type="button"
          onClick={() => void login()}
          className="mt-5 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
        >
          Přihlásit se
        </button>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-white">Moje rezervace a výpůjčky</h1>
          <p className="mt-1 text-sm text-slate-400">Přehled vašich rezervací stolů i vypůjčených her z heren.</p>
        </div>
        <Link to="/venues" className="text-sm font-semibold text-amber-300 hover:text-amber-200">
          ← Zpět na přehled heren
        </Link>
      </header>

      <VenueReservationsList />
      <VenueGameLoansList />
    </main>
  )
}
