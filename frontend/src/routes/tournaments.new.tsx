import { useEffect, useState, type FormEvent } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { GameSearchSelect } from '../components/games/GameSearchSelect'
import { GroupEventVisibilityPicker } from '../components/groups/GroupEventVisibilityPicker'
import { VenueLocationField } from '../components/venues/VenueLocationField'
import { TrophyIcon } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { ApiError, api } from '../lib/api'
import { TOURNAMENT_FORMAT_META } from '../lib/tournament-labels'
import type { Game } from '../types/api'
import type { Plugin, PluginsListResponse } from '../types/plugin'
import type {
  CreateTournamentPayload,
  Tournament,
  TournamentFormat,
  TournamentLocationType,
} from '../types/tournament'

export const Route = createFileRoute('/tournaments/new')({
  validateSearch: (search: Record<string, unknown>): { groupId?: string; gameId?: string } => ({
    groupId: typeof search.groupId === 'string' ? search.groupId : undefined,
    gameId: typeof search.gameId === 'string' ? search.gameId : undefined,
  }),
  component: NewTournamentPage,
})

function getDefaultStartInput(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  tomorrow.setMinutes(0, 0, 0)
  const local = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 16)
}

function NewTournamentPage() {
  const navigate = useNavigate()
  const { isAuthenticated, isLoading: isAuthLoading, login } = useAuth()
  const { groupId: initialGroupId } = Route.useSearch()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [groupId, setGroupId] = useState(initialGroupId || '')
  const [isPublic, setIsPublic] = useState(true)
  const [selectedGame, setSelectedGame] = useState<Game | null>(null)
  const [availablePlugins, setAvailablePlugins] = useState<Plugin[]>([])
  const [pluginId, setPluginId] = useState('')
  const [format, setFormat] = useState<TournamentFormat>('SINGLE_ELIMINATION')
  const [locationType, setLocationType] = useState<TournamentLocationType>('OFFLINE')
  const [location, setLocation] = useState('')
  const [startTime, setStartTime] = useState(getDefaultStartInput)
  const [minParticipants, setMinParticipants] = useState(2)
  const [maxParticipants, setMaxParticipants] = useState(16)
  const [groupCount, setGroupCount] = useState(2)
  const [advancingPerGroup, setAdvancingPerGroup] = useState(2)
  const [rulesNotes, setRulesNotes] = useState('')
  const [prizeDescription, setPrizeDescription] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let isCancelled = false
    if (!selectedGame) {
      setAvailablePlugins([])
      setPluginId('')
      return
    }
    api
      .get<PluginsListResponse>('/plugins', { gameId: selectedGame.id })
      .then((res) => {
        if (!isCancelled) {
          setAvailablePlugins(res.plugins.filter((p) => p.status === 'APPROVED'))
        }
      })
      .catch(() => {
        if (!isCancelled) setAvailablePlugins([])
      })

    return () => {
      isCancelled = true
    }
  }, [selectedGame])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    if (!selectedGame) {
      setErrorMessage('Vyberte prosím deskovou hru, ve které se bude turnaj hrát.')
      return
    }
    if (title.trim().length < 3) {
      setErrorMessage('Název turnaje musí mít alespoň 3 znaky.')
      return
    }
    if (maxParticipants < minParticipants) {
      setErrorMessage('Maximální počet hráčů nesmí být menší než minimální počet hráčů.')
      return
    }

    const startDate = new Date(startTime)
    if (Number.isNaN(startDate.getTime())) {
      setErrorMessage('Zadejte prosím platný čas zahájení turnaje.')
      return
    }

    setIsSubmitting(true)
    try {
      const payload: CreateTournamentPayload = {
        title: title.trim(),
        description: description.trim() || undefined,
        gameId: selectedGame.id,
        pluginId: pluginId || null,
        groupId: groupId || null,
        isPublic: groupId ? isPublic : true,
        format,
        locationType,
        location: location.trim() || undefined,
        startTime: startDate.toISOString(),
        minParticipants,
        maxParticipants,
        groupCount: format === 'GROUPS_AND_PLAYOFF' ? groupCount : 2,
        advancingPerGroup: format === 'GROUPS_AND_PLAYOFF' ? advancingPerGroup : 2,
        rulesNotes: rulesNotes.trim() || undefined,
        prizeDescription: prizeDescription.trim() || undefined,
      }

      const data = await api.post<{ tournament: Tournament }>('/tournaments', payload)
      await navigate({
        to: '/tournaments/$tournamentId',
        params: { tournamentId: data.tournament.id },
      })
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'Turnaj se nepodařilo založit. Zkontrolujte zadané údaje a zkuste to znovu.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isAuthLoading && !isAuthenticated) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12 text-center">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8">
          <TrophyIcon className="mx-auto h-10 w-10 text-amber-400" />
          <h1 className="mt-3 text-xl font-bold text-white">Založení turnaje</h1>
          <p className="mt-2 text-sm text-slate-400">
            Pro založení nového turnaje nebo ligy se prosím nejprve přihlaste.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => void login()}
              className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              Přihlásit se
            </button>
            <Link
              to="/tournaments"
              className="rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Zpět na přehled
            </Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        {initialGroupId ? (
          <Link
            to="/community/$groupId"
            params={{ groupId: initialGroupId }}
            className="text-sm text-slate-400 hover:text-amber-400"
          >
            ← Zpět do herní skupiny
          </Link>
        ) : (
          <Link to="/tournaments" className="text-sm text-slate-400 hover:text-amber-400">
            ← Zpět na turnaje a ligy
          </Link>
        )}
        <h1 className="mt-2 text-3xl font-extrabold text-white">Založit nový turnaj</h1>
        <p className="mt-1 text-sm text-slate-400">
          Nastavte hru, soutěžní formát, kapacitu hráčů a otevřete registrace.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
      >
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            {errorMessage}
          </div>
        )}

        <div>
          <label htmlFor="tournament-title" className="mb-1.5 block text-sm font-medium text-slate-200">
            Název turnaje *
          </label>
          <input
            id="tournament-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Např. Podzimní pohár v Catanu"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <GameSearchSelect
          selectedGame={selectedGame}
          onSelectGame={setSelectedGame}
          onClearGame={() => {
            setSelectedGame(null)
            setPluginId('')
          }}
          label="Desková hra *"
          required
          placeholder="Vyhledejte hru (např. Catan, Šachy, Carcassonne)..."
        />

        {availablePlugins.length > 0 && (
          <div>
            <label htmlFor="tournament-plugin" className="mb-1.5 block text-sm font-medium text-slate-200">
              Digitální pomůcka ke hře (volitelné)
            </label>
            <select
              id="tournament-plugin"
              value={pluginId}
              onChange={(e) => setPluginId(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            >
              <option value="">Bez digitální pomůcky</option>
              {availablePlugins.map((plugin) => (
                <option key={plugin.id} value={plugin.id}>
                  {plugin.name} (v{plugin.version})
                </option>
              ))}
            </select>
          </div>
        )}

        <GroupEventVisibilityPicker
          groupId={groupId}
          onGroupIdChange={setGroupId}
          isPublic={isPublic}
          onIsPublicChange={setIsPublic}
          entityLabel="turnaj"
        />

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-200">Formát soutěže *</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(Object.keys(TOURNAMENT_FORMAT_META) as TournamentFormat[]).map((key) => {
              const meta = TOURNAMENT_FORMAT_META[key]
              const isSelected = format === key
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setFormat(key)}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    isSelected
                      ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/50'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                  }`}
                >
                  <div className="text-sm font-semibold text-white">{meta.label}</div>
                  <p className="mt-1 text-xs text-slate-400">{meta.description}</p>
                </button>
              )
            })}
          </div>
        </fieldset>

        {format === 'GROUPS_AND_PLAYOFF' && (
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-purple-500/25 bg-purple-500/5 p-4 sm:grid-cols-2">
            <div>
              <label htmlFor="group-count" className="mb-1 block text-xs font-medium text-slate-300">
                Počet základních skupin (2–8)
              </label>
              <input
                id="group-count"
                type="number"
                min={2}
                max={8}
                value={groupCount}
                onChange={(e) => setGroupCount(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label htmlFor="advancing-count" className="mb-1 block text-xs font-medium text-slate-300">
                Postupujících z každé skupiny (1–4)
              </label>
              <input
                id="advancing-count"
                type="number"
                min={1}
                max={4}
                value={advancingPerGroup}
                onChange={(e) => setAdvancingPerGroup(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <span className="mb-1.5 block text-sm font-medium text-slate-200">Způsob konání</span>
            <div className="grid grid-cols-2 gap-2">
              {(['OFFLINE', 'ONLINE'] as TournamentLocationType[]).map((loc) => (
                <button
                  key={loc}
                  type="button"
                  aria-pressed={locationType === loc}
                  onClick={() => {
                    if (loc !== locationType) {
                      setLocationType(loc)
                      setLocation('')
                    }
                  }}
                  className={`rounded-xl border py-2.5 text-sm font-medium transition ${
                    locationType === loc
                      ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                      : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {loc === 'OFFLINE' ? 'Naživo v klubu' : 'Online'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="start-time" className="mb-1.5 block text-sm font-medium text-slate-200">
              Zahájení turnaje *
            </label>
            <input
              id="start-time"
              type="datetime-local"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        {locationType === 'OFFLINE' ? (
          <VenueLocationField
            id="tournament-location"
            label="Místo konání"
            value={location}
            onChange={setLocation}
            customPlaceholder="Např. Klub Deskoverz, Praha"
            maxLength={200}
          />
        ) : (
          <div>
            <label htmlFor="tournament-location" className="mb-1.5 block text-sm font-medium text-slate-200">
              Kde se komunikuje
            </label>
            <input
              id="tournament-location"
              type="text"
              maxLength={200}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Např. Herní stoly na platformě"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="min-players" className="mb-1.5 block text-sm font-medium text-slate-200">
              Minimálně hráčů
            </label>
            <input
              id="min-players"
              type="number"
              min={2}
              max={128}
              value={minParticipants}
              onChange={(e) => setMinParticipants(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="max-players" className="mb-1.5 block text-sm font-medium text-slate-200">
              Maximálně hráčů
            </label>
            <input
              id="max-players"
              type="number"
              min={2}
              max={128}
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prize-desc" className="mb-1.5 block text-sm font-medium text-slate-200">
              Ceny pro vítěze (volitelné)
            </label>
            <input
              id="prize-desc"
              type="text"
              value={prizeDescription}
              onChange={(e) => setPrizeDescription(e.target.value)}
              placeholder="Např. Putovní pohár a poukaz do herny"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500"
            />
          </div>
          <div>
            <label htmlFor="rules-notes" className="mb-1.5 block text-sm font-medium text-slate-200">
              Speciální pravidla (volitelné)
            </label>
            <input
              id="rules-notes"
              type="text"
              value={rulesNotes}
              onChange={(e) => setRulesNotes(e.target.value)}
              placeholder="Např. Časový limit 45 minut na partii"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500"
            />
          </div>
        </div>

        <div>
          <label htmlFor="tournament-desc" className="mb-1.5 block text-sm font-medium text-slate-200">
            Popis turnaje (volitelné)
          </label>
          <textarea
            id="tournament-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Krátké představení akce, občerstvení, harmonogram..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
          <Link
            to="/tournaments"
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800"
          >
            Zrušit
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Zakládám turnaj...' : 'Vytvořit turnaj'}
          </button>
        </div>
      </form>
    </main>
  )
}
