import { createFileRoute } from '@tanstack/react-router'
import { VenueGameLoansList } from '../components/venues/VenueGameLoansList'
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
        <h1 className="text-2xl font-bold text-white">Moje výpůjčky</h1>
        <p className="mt-2 text-sm text-slate-400">Pro zobrazení výpůjček se prosím přihlaste.</p>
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
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <VenueGameLoansList />
    </main>
  )
}
