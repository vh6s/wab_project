import { createFileRoute } from '@tanstack/react-router'
import { ShoppingBagIcon } from '../components/icons'

export const Route = createFileRoute('/market')({ component: MarketPage })

function MarketPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
          <ShoppingBagIcon className="h-4 w-4" />
          Komunitní inzerce
        </div>
        <h1 className="text-3xl font-black text-white mt-1">Bazar her</h1>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-12 text-center space-y-3">
        <ShoppingBagIcon className="mx-auto h-12 w-12 text-slate-600" />
        <h2 className="text-lg font-bold text-white">Tato sekce se připravuje</h2>
        <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
          Nákup a prodej her mezi hráči s automatickým upozorněním na hledané tituly bude brzy k dispozici.
        </p>
      </div>
    </div>
  )
}
