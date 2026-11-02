import { useState, type FormEvent } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { DiceIcon, PlusCircleIcon } from '../components/icons'
import { api, ApiError } from '../lib/api'
import type { Game } from '../types/api'

export const Route = createFileRoute('/games/new')({
  component: CreateGamePage,
})

const CATEGORIES = [
  'Strategické hry',
  'Rodinné hry',
  'Párty hry',
  'Tematické hry',
  'Karetní hry',
  'Kostkové hry',
  'Válečné hry',
  'Abstraktní hry',
  'Sběratelské a karetní',
  'Dětské hry',
  'Rozšíření',
]

function CreateGamePage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const navigate = useNavigate()

  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Strategické hry')
  const [yearPublished, setYearPublished] = useState<string>(String(new Date().getFullYear()))
  const [minPlayers, setMinPlayers] = useState(2)
  const [maxPlayers, setMaxPlayers] = useState(4)
  const [playTimeMinutes, setPlayTimeMinutes] = useState<string>('60')
  const [minAge, setMinAge] = useState<string>('10')
  const [imageUrl, setImageUrl] = useState('')
  const [description, setDescription] = useState('')
  const [isExpansion, setIsExpansion] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!authLoading && !isAuthenticated) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <DiceIcon className="mx-auto h-12 w-12 text-amber-400" />
        <h1 className="text-xl font-bold text-white">Přihlášení vyžadováno</h1>
        <p className="text-sm text-slate-300">Pro přidání nové deskové hry do katalogu se prosím přihlaste.</p>
        <Link to="/login" className="inline-block rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950">
          Přihlásit se
        </Link>
      </div>
    )
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!title.trim()) {
      setError('Zadejte prosím název deskové hry.')
      return
    }
    if (Number(maxPlayers) < Number(minPlayers)) {
      setError('Maximální počet hráčů musí být alespoň stejný jako minimální.')
      return
    }

    setSubmitting(true)
    try {
      const res = await api.post<{ game: Game }>('/games', {
        title: title.trim(),
        category,
        yearPublished: yearPublished ? Number(yearPublished) : undefined,
        minPlayers: Number(minPlayers),
        maxPlayers: Number(maxPlayers),
        playTimeMinutes: playTimeMinutes ? Number(playTimeMinutes) : undefined,
        minAge: minAge ? Number(minAge) : undefined,
        imageUrl: imageUrl.trim() || undefined,
        description: description.trim() || undefined,
        isExpansion,
      })

      navigate({ to: '/games/$gameId', params: { gameId: res.game.id } })
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('Nepodařilo se uložit deskovou hru. Zkuste to prosím znovu.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/games" className="text-sm font-semibold text-slate-300 hover:text-amber-400 transition-colors">
          ← Zpět do katalogu her
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-800 bg-[#0d111a] p-6 sm:p-8 space-y-6">
        <div className="space-y-1 border-b border-slate-800 pb-4">
          <h1 className="text-2xl font-extrabold text-white">Přidat deskovou hru do katalogu</h1>
          <p className="text-sm text-slate-300">
            Doplňte základní informace o hře, abyste k ní mohli zakládat stoly, přidávat herní pluginy a sledovat statistiky.
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm font-semibold text-rose-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="game-title" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Název hry *
            </label>
            <input
              id="game-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="např. Osadníci z Katanu"
              className="w-full rounded-xl border border-slate-800 bg-[#121723] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="game-category" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Kategorie
            </label>
            <select
              id="game-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-[#121723] px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="game-year" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Rok vydání
            </label>
            <input
              id="game-year"
              type="number"
              value={yearPublished}
              onChange={(e) => setYearPublished(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-[#121723] px-4 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="game-min-players" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Min. počet hráčů
            </label>
            <input
              id="game-min-players"
              type="number"
              min={1}
              max={99}
              value={minPlayers}
              onChange={(e) => setMinPlayers(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-800 bg-[#121723] px-4 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="game-max-players" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Max. počet hráčů
            </label>
            <input
              id="game-max-players"
              type="number"
              min={1}
              max={99}
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-800 bg-[#121723] px-4 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="game-playtime" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Herní doba (v minutách)
            </label>
            <input
              id="game-playtime"
              type="number"
              min={1}
              value={playTimeMinutes}
              onChange={(e) => setPlayTimeMinutes(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-[#121723] px-4 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="game-min-age" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Doporučený věk (od)
            </label>
            <input
              id="game-min-age"
              type="number"
              min={1}
              value={minAge}
              onChange={(e) => setMinAge(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-[#121723] px-4 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="game-image" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Odkaz na obrázek přebalu (volitelné)
            </label>
            <input
              id="game-image"
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-slate-800 bg-[#121723] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="inline-flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isExpansion}
                onChange={(e) => setIsExpansion(e.target.checked)}
                className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-amber-500"
              />
              <span className="text-sm text-slate-200">Jedná se o rozšíření ke hře</span>
            </label>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="game-description" className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
              Popis a pravidla hry
            </label>
            <textarea
              id="game-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Stručné představení hry, tématu a hlavních herních mechanik..."
              className="w-full rounded-xl border border-slate-800 bg-[#121723] p-4 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
          <Link
            to="/games"
            className="rounded-xl border border-slate-800 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-300 hover:text-white"
          >
            Zrušit
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 transition-colors"
          >
            <PlusCircleIcon className="h-4 w-4" />
            <span>{submitting ? 'Ukládání...' : 'Uložit do katalogu'}</span>
          </button>
        </div>
      </form>
    </div>
  )
}

