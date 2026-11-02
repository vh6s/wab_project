import { createFileRoute, Link } from '@tanstack/react-router'
import { ShoppingBagIcon } from '../components/icons'

export const Route = createFileRoute('/market')({ component: MarketPage })

function MarketPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Bazar deskových her</h1>
        <p className="text-sm text-slate-300 mt-1">
          Nákup, prodej a výměna deskových her mezi hráči.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center space-y-4">
        <ShoppingBagIcon className="mx-auto h-10 w-10 text-amber-400" />
        <h2 className="text-lg font-bold text-white">Tato sekce se připravuje</h2>
        <p className="text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
          Komunitní bazar her bude brzy k dispozici. Prozatím si můžete označit hry ve své sbírce v katalogu.
        </p>
        <div className="pt-2">
          <Link
            to="/games"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            Přejít do katalogu her
          </Link>
        </div>
      </div>
    </div>
  )
}
