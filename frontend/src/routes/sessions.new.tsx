import { useState, useEffect, type FormEvent } from 'react'
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { SwordsIcon, PlusCircleIcon } from '../components/icons'
import { api, ApiError } from '../lib/api'
import type { Game, GameSession } from '../types/api'
import type { Plugin, PluginsListResponse } from '../types/plugin'

export const Route = createFileRoute('/sessions/new')({
  component: CreateSessionPage,
})

function CreateSessionPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const navigate = useNavigate()

  const [games, setGames] = useState<Game[]>([])
  const [loadingGames, setLoadingGames] = useState(true)

  // Form states
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [gameId, setGameId] = useState('')
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [pluginId, setPluginId] = useState<string>('')
  const [locationType, setLocationType] = useState<'OFFLINE' | 'ONLINE'>('OFFLINE')
  const [location, setLocation] = useState('')
  const [startTime, setStartTime] = useState(() => {
    const d = new Date(Date.now() + 3600000 * 2) // default to 2 hours in the future
    return d.toISOString().slice(0, 16)
  })
  const [minPlayers, setMinPlayers] = useState(2)
  const [maxPlayers, setMaxPlayers] = useState(4)
  const [experienceLevel, setExperienceLevel] = useState<'ALL' | 'BEGINNER' | 'EXPERIENCED' | 'COMPETITIVE'>('ALL')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadGames() {
      try {
        const res = await api.get<{ games?: Game[] } | Game[]>('/games')
        const items = Array.isArray(res) ? res : (res?.games ?? [])
        setGames(items)
        if (items.length > 0) {
          setGameId(items[0].id)
        }
      } catch {
        setGames([])
      } finally {
        setLoadingGames(false)
      }
    }
    loadGames()
  }, [])

  useEffect(() => {
    if (!gameId) {
      setPlugins([])
      setPluginId('')
      return
    }

    async function loadGamePlugins() {
      try {
        const res = await api.get<PluginsListResponse>('/plugins', { gameId })
        const list = res.plugins || []
        setPlugins(list)
        if (list.length > 0) {
          setPluginId(list[0].id)
        } else {
          setPluginId('')
        }
      } catch {
        setPlugins([])
        setPluginId('')
      }
    }
    loadGamePlugins()
  }, [gameId])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!gameId) {
      setError('Vyberte prosím deskovou hru z katalogu.')
      return
    }

    if (maxPlayers < minPlayers) {
      setError('Maximální počet hráčů musí být větší nebo roven minimálnímu počtu.')
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        title,
        description: description.trim() || undefined,
        gameId,
        pluginId: pluginId || undefined,
        startTime: new Date(startTime).toISOString(),
        locationType,
        location: locationType === 'OFFLINE' ? (location.trim() || undefined) : undefined,
        minPlayers: Number(minPlayers),
        maxPlayers: Number(maxPlayers),
        isPublic: true,
        experienceLevel,
      }

      const res = await api.post<{ session: GameSession }>('/sessions', payload)
      navigate({
        to: '/sessions/$sessionId',
        params: { sessionId: res.session.id },
      })
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.details && err.details.length > 0) {
          setError(err.details.map((d) => d.message).join(', '))
        } else {
          setError(err.message)
        }
      } else {
        setError('Nepodařilo se vytvořit sezení. Zkontrolujte vyplněné údaje.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="h-8 w-48 bg-slate-800 rounded animate-pulse mx-auto" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <SwordsIcon className="mx-auto h-16 w-16 text-slate-600" />
        <h1 className="text-2xl font-bold text-white">Přihlášení vyžadováno</h1>
        <p className="text-sm text-slate-400">
          Pro založení nového herního stolu se musíte nejprve přihlásit ke svému účtu.
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link
            to="/login"
            className="rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            Přihlásit se
          </Link>
          <Link
            to="/register"
            className="rounded-xl border border-slate-700 bg-slate-800 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            Registrovat se
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <Link
          to="/sessions"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-amber-400 transition-colors mb-2"
        >
          <span>← Zpět na seznam sezení</span>
        </Link>
        <h1 className="text-3xl font-black text-white">Založit nový herní stůl</h1>
        <p className="text-sm text-slate-400 mt-1">
          Vytvořte otevřené nebo soukromé sezení a pozvěte spoluhráče.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300">
          <p className="font-semibold">⚠️ {error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 rounded-3xl border border-slate-800 bg-slate-900/60 p-8 backdrop-blur-sm">
        {/* Title */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Název sezení *
          </label>
          <input
            type="text"
            required
            minLength={3}
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="např. Páteční večerní Duna na pohodu"
            className="mt-1.5 block w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>

        {/* Game selection */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Desková hra *
          </label>
          {loadingGames ? (
            <div className="mt-1.5 h-10 w-full animate-pulse rounded-xl bg-slate-800" />
          ) : games.length === 0 ? (
            <p className="mt-1 text-xs text-amber-400">
              V katalogu zatím nejsou žádné hry. Nejprve přidejte hru do katalogu.
            </p>
          ) : (
            <select
              value={gameId}
              onChange={(e) => setGameId(e.target.value)}
              className="mt-1.5 block w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
            >
              {games.map((g) => (
                <option key={g.id} value={g.id} className="bg-slate-900 text-white">
                  {g.title} ({g.minPlayers} - {g.maxPlayers} hráčů)
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Community Plugin Selector */}
        <div>
          <div className="flex items-center justify-between">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Herní rozhraní & Plugin stolu (volitelné)
            </label>
            {plugins.length > 0 && (
              <span className="text-[11px] font-semibold text-emerald-400">
                K dispozici {plugins.length} {plugins.length === 1 ? 'plugin' : 'pluginy'}
              </span>
            )}
          </div>
          <select
            value={pluginId}
            onChange={(e) => setPluginId(e.target.value)}
            className="mt-1.5 block w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          >
            <option value="" className="bg-slate-900 text-slate-400">
              Žádný plugin (standardní stůl se základním zápisem)
            </option>
            {plugins.map((p) => (
              <option key={p.id} value={p.id} className="bg-slate-900 text-white">
                🧩 {p.name} (v{p.version})
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-slate-400">
            Plugin přizpůsobí lobby stolu digitální hráčskou deskou, počítadly surovin nebo kostkami pro danou deskovku.
          </p>
        </div>

        {/* Location Type */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Formát hraní
            </label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLocationType('OFFLINE')}
                className={`rounded-xl border p-2.5 text-xs font-semibold transition-all ${
                  locationType === 'OFFLINE'
                    ? 'border-amber-500 bg-amber-500/20 text-amber-400'
                    : 'border-slate-700 bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                📍 Osobní sraz
              </button>
              <button
                type="button"
                onClick={() => setLocationType('ONLINE')}
                className={`rounded-xl border p-2.5 text-xs font-semibold transition-all ${
                  locationType === 'ONLINE'
                    ? 'border-amber-500 bg-amber-500/20 text-amber-400'
                    : 'border-slate-700 bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                🌐 Online
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Začátek sezení *
            </label>
            <input
              type="datetime-local"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="mt-1.5 block w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
          </div>
        </div>

        {/* Location address if OFFLINE */}
        {locationType === 'OFFLINE' && (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Místo setkání (adresa nebo herna)
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="např. Herna Black Oil, Kotlářská 12, Brno"
              className="mt-1.5 block w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
          </div>
        )}

        {/* Players count & Experience level */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Min. hráčů
            </label>
            <input
              type="number"
              min={1}
              max={12}
              value={minPlayers}
              onChange={(e) => setMinPlayers(Number(e.target.value))}
              className="mt-1.5 block w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Max. hráčů
            </label>
            <input
              type="number"
              min={1}
              max={12}
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(Number(e.target.value))}
              className="mt-1.5 block w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Zkušenostní úroveň
            </label>
            <select
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value as 'ALL' | 'BEGINNER' | 'EXPERIENCED' | 'COMPETITIVE')}
              className="mt-1.5 block w-full rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            >
              <option value="ALL">Všichni vítáni</option>
              <option value="BEGINNER">Začátečníci</option>
              <option value="EXPERIENCED">Zkušení hráči</option>
              <option value="COMPETITIVE">Kompetitivní</option>
            </select>
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Doplňující informace
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Napište podrobnosti o hře, pravidlech či občerstvení..."
            className="mt-1.5 block w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>

        {/* Submit */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:from-amber-400 hover:to-amber-500 transition-all disabled:opacity-50"
          >
            <PlusCircleIcon className="h-5 w-5" />
            <span>{submitting ? 'Vytvářím stůl...' : 'Vytvořit a otevřít sezení'}</span>
          </button>
        </div>
      </form>
    </div>
  )
}

