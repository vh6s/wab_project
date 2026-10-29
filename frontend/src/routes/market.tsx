import { createFileRoute } from '@tanstack/react-router'
import { ShoppingBagIcon, PlusCircleIcon, BellIcon } from '../components/icons'

export const Route = createFileRoute('/market')({ component: MarketPage })

function MarketPage() {
  const listings = [
    {
      id: 'list-1',
      title: 'Scythe + rozšíření Invaders from Afar',
      game: 'Scythe',
      condition: 'Výborný stav (1x hrané)',
      price: '1 650 Kč',
      seller: 'Martin_K',
      city: 'Ostrava (nebo Zásilkovna)',
    },
    {
      id: 'list-2',
      title: 'Terraforming Mars (komplet v obalech)',
      game: 'Terraforming Mars',
      condition: 'Jako nové',
      price: '950 Kč',
      seller: 'Lukas_B',
      city: 'Praha (osobně)',
    },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <ShoppingBagIcon className="h-4 w-4" />
            Integrovaný bazar deskových her
          </div>
          <h1 className="text-3xl font-black text-white mt-1">Komunitní bazar & Inzerce</h1>
          <p className="text-sm text-slate-400 mt-1">
            Kupujte a prodávejte hry bezpečně. Pokud máte hru ve wishlistu, systém vás okamžitě upozorní na nový inzerát.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <BellIcon className="h-4 w-4 text-amber-400" />
            <span>Hlídané tituly</span>
          </button>
          <button
            type="button"
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-2.5 text-xs font-bold text-slate-950 hover:from-amber-400"
          >
            <PlusCircleIcon className="h-4 w-4" />
            <span>Přidat inzerát</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {listings.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm hover:border-amber-500/40 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-amber-400">{item.game}</span>
                <span className="text-xl font-black text-emerald-400">{item.price}</span>
              </div>
              <h2 className="text-lg font-bold text-white mb-2">{item.title}</h2>
              <p className="text-xs text-slate-400">Stav: <span className="text-slate-300 font-medium">{item.condition}</span></p>
              <p className="text-xs text-slate-400 mt-1">📍 Lokalita: {item.city}</p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400">Prodejce: <strong>{item.seller}</strong></span>
              <button
                type="button"
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
              >
                Kontaktovat prodejce
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

