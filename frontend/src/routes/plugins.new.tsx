import { useState, useEffect } from 'react'
import { useNavigate, Link, createFileRoute } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Game } from '../types/api'
import type { PluginUiSchema, CreatePluginPayload } from '../types/plugin'
import { PLUGIN_TEMPLATES, type PluginTemplate } from '../lib/plugin-templates'
import { PluginRenderer } from '../components/plugins/PluginRenderer'
import { useAuth } from '../context/AuthContext'
import { PlusCircleIcon, DiceIcon, SwordsIcon } from '../components/icons'

export const Route = createFileRoute('/plugins/new')({
  component: CreatePluginPage,
})

function CreatePluginPage() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()

  const [games, setGames] = useState<Game[]>([])
  const [selectedGameId, setSelectedGameId] = useState<string>('')
  const [name, setName] = useState<string>('')
  const [description, setDescription] = useState<string>('')
  const [version, setVersion] = useState<string>('1.0.0')

  // Schema state
  const [schema, setSchema] = useState<PluginUiSchema>(PLUGIN_TEMPLATES[0].schema)
  const [jsonText, setJsonText] = useState<string>(
    JSON.stringify(PLUGIN_TEMPLATES[0].schema, null, 2)
  )
  const [jsonError, setJsonError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'visual' | 'json'>('visual')

  const [loadingGames, setLoadingGames] = useState<boolean>(true)
  const [submitting, setSubmitting] = useState<boolean>(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    async function loadGames() {
      try {
        const gamesRes = await api.get<{ total?: number; games?: Game[] } | Game[]>('/games')
        const items = Array.isArray(gamesRes) ? gamesRes : (gamesRes?.games ?? [])
        setGames(items)
        if (items.length > 0) {
          // Pre-select game matching first template if possible
          const match = items.find((g) =>
            g.title.toLowerCase().includes('terraforming')
          )
          setSelectedGameId(match ? match.id : items[0].id)
        }
      } catch (err) {
        console.error('Failed to load games:', err)
      } finally {
        setLoadingGames(false)
      }
    }
    loadGames()
  }, [])

  // Apply predefined template
  const handleApplyTemplate = (template: PluginTemplate) => {
    setName(template.name)
    setDescription(template.description)
    setSchema(template.schema)
    setJsonText(JSON.stringify(template.schema, null, 2))
    setJsonError(null)

    const matchedGame = games.find((g) =>
      g.title.toLowerCase().includes(template.targetGameTitle.toLowerCase())
    )
    if (matchedGame) {
      setSelectedGameId(matchedGame.id)
    }
  }

  // Handle JSON editor changes
  const handleJsonChange = (val: string) => {
    setJsonText(val)
    try {
      const parsed = JSON.parse(val)
      if (parsed && Array.isArray(parsed.widgets)) {
        setSchema(parsed)
        setJsonError(null)
      } else {
        setJsonError('Schéma musí být objekt obsahující pole "widgets".')
      }
    } catch (e: any) {
      setJsonError('Neplatný formát zápisu (chyba syntaxe).')
    }
  }

  // Visual Builder Quick Actions
  const handleAddWidget = (type: 'counter' | 'dice_roller' | 'timer' | 'track') => {
    const newWidgetId = `widget_${Date.now()}`
    let newWidget: any

    if (type === 'counter') {
      newWidget = {
        id: newWidgetId,
        type: 'counter',
        label: 'Nové počítadlo',
        defaultValue: 0,
        step: 1,
        color: 'amber',
        icon: '⭐',
        scope: 'per_player',
      }
    } else if (type === 'dice_roller') {
      newWidget = {
        id: newWidgetId,
        type: 'dice_roller',
        label: 'Hod kostkou',
        diceType: 'd6',
        scope: 'shared',
      }
    } else if (type === 'timer') {
      newWidget = {
        id: newWidgetId,
        type: 'timer',
        label: 'Časový limit tahu',
        durationSeconds: 60,
        scope: 'shared',
      }
    } else {
      newWidget = {
        id: newWidgetId,
        type: 'track',
        label: 'Herní stupnice',
        min: 0,
        max: 10,
        step: 1,
        defaultValue: 0,
        scope: 'shared',
      }
    }

    const updatedSchema: PluginUiSchema = {
      ...schema,
      widgets: [...schema.widgets, newWidget],
    }
    setSchema(updatedSchema)
    setJsonText(JSON.stringify(updatedSchema, null, 2))
  }

  const handleRemoveWidget = (index: number) => {
    const updated = [...schema.widgets]
    updated.splice(index, 1)
    const updatedSchema: PluginUiSchema = { ...schema, widgets: updated }
    setSchema(updatedSchema)
    setJsonText(JSON.stringify(updatedSchema, null, 2))
  }

  // Submit plugin to API
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAuthenticated) {
      setFormError('Pro vytvoření a odeslání herního pluginu se prosím nejprve přihlaste.')
      return
    }

    if (!selectedGameId) {
      setFormError('Vyberte prosím deskovou hru, pro kterou je plugin určen.')
      return
    }

    if (!name.trim()) {
      setFormError('Zadejte prosím název pluginu.')
      return
    }

    if (jsonError) {
      setFormError('Opravte prosím chyby v definici rozhraní před odesláním.')
      return
    }

    try {
      setSubmitting(true)
      setFormError(null)

      const payload: CreatePluginPayload = {
        name: name.trim(),
        description: description.trim() || undefined,
        version: version.trim() || '1.0.0',
        gameId: selectedGameId,
        uiSchema: schema,
      }

      await api.post('/plugins', payload)
      setSuccessMessage('Herní plugin byl úspěšně vytvořen a odeslán do komunitního schvalovacího procesu!')

      setTimeout(() => {
        navigate({ to: '/plugins' })
      }, 1500)
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message)
      } else {
        setFormError('Při ukládání pluginu došlo k chybě. Zkontrolujte prosím připojení k síti a zkuste to znovu.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Page Title & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
            <Link to="/plugins" className="hover:text-amber-400 transition-colors">
              Pluginy
            </Link>
            <span>/</span>
            <span className="text-amber-400">Tvůrce pluginu</span>
          </div>
          <h1 className="text-3xl font-black text-white mt-1">Vytvořit herní plugin</h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Navrhněte vlastní digitální asistent, herní desku nebo počítadlo pro libovolnou deskovou hru.
          </p>
        </div>

        {/* Template Quick Loader */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-400 hidden lg:inline">Šablony:</span>
          <div className="flex flex-wrap gap-1.5">
            {PLUGIN_TEMPLATES.map((tmpl) => (
              <button
                key={tmpl.id}
                type="button"
                onClick={() => handleApplyTemplate(tmpl)}
                className="rounded-xl border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-500 hover:text-white transition-all"
              >
                {tmpl.targetGameTitle}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Form Feedback */}
      {formError && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-medium text-rose-300">
          {formError}
        </div>
      )}
      {successMessage && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs font-bold text-emerald-300">
          ✓ {successMessage}
        </div>
      )}

      {/* Main Split Layout: Editor on Left, Live Preview on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Side: Form and Schema Builder (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Basic Info Box */}
            <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm space-y-4">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                1. Základní informace
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Název pluginu *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Např. Počítadlo zdrojů a kol"
                    className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Verze
                  </label>
                  <input
                    type="text"
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    placeholder="1.0.0"
                    className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Target Game Select */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  Cílová desková hra z katalogu *
                </label>
                <select
                  required
                  value={selectedGameId}
                  onChange={(e) => setSelectedGameId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                >
                  <option value="" disabled>
                    {loadingGames ? 'Načítání her...' : 'Vyberte deskovou hru...'}
                  </option>
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} ({g.category || 'Desková hra'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  Popis funkcionality a pravidla
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="K čemu plugin slouží a jak pomáhá hráčům během partie..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Layout & Widgets Box */}
            <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                  2. Rozhraní & Herní prvky
                </h2>

                {/* Tabs switch */}
                <div className="flex rounded-xl bg-slate-800/80 p-1 border border-slate-700">
                  <button
                    type="button"
                    onClick={() => setActiveTab('visual')}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                      activeTab === 'visual'
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Vizuální editor
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('json')}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                      activeTab === 'json'
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Editor kódu
                  </button>
                </div>
              </div>

              {/* Visual Mode */}
              {activeTab === 'visual' && (
                <div className="space-y-4">
                  {/* Quick Add Widget Bar */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-800/30 p-3 space-y-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Přidat nový herní prvek:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddWidget('counter')}
                        className="flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-slate-700 transition-colors"
                      >
                        <span>🪙</span>
                        <span>Počítadlo surovin</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddWidget('dice_roller')}
                        className="flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-slate-700 transition-colors"
                      >
                        <span>🎲</span>
                        <span>Hod kostkou</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddWidget('timer')}
                        className="flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-slate-700 transition-colors"
                      >
                        <span>⏱️</span>
                        <span>Časovač na tah</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddWidget('track')}
                        className="flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-slate-700 transition-colors"
                      >
                        <span>📊</span>
                        <span>Herní stupnice</span>
                      </button>
                    </div>
                  </div>

                  {/* List of configured widgets */}
                  <div className="space-y-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Nakonfigurované prvky ({schema.widgets.length}):
                    </span>
                    {schema.widgets.map((widget, idx) => (
                      <div
                        key={widget.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-800/40 px-4 py-3"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-700/80 text-sm">
                            {widget.type === 'counter'
                              ? '🪙'
                              : widget.type === 'dice_roller'
                              ? '🎲'
                              : widget.type === 'timer'
                              ? '⏱️'
                              : widget.type === 'track'
                              ? '📊'
                              : '💡'}
                          </span>
                          <div>
                            <span className="text-xs font-bold text-white block">
                              {widget.label}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Typ: {widget.type} • Rozsah:{' '}
                              {widget.scope === 'per_player' ? 'Každý hráč zvlášť' : 'Sdílené u stolu'}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveWidget(idx)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-400 transition-colors"
                          title="Odstranit prvek"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* JSON Mode */}
              {activeTab === 'json' && (
                <div className="space-y-2">
                  <textarea
                    rows={14}
                    value={jsonText}
                    onChange={(e) => handleJsonChange(e.target.value)}
                    className="w-full font-mono text-xs rounded-xl border border-slate-700 bg-slate-950 p-3 text-amber-300 focus:border-amber-500 focus:outline-none"
                    spellCheck={false}
                  />
                  {jsonError && (
                    <p className="text-[11px] text-rose-400 font-medium">⚠️ {jsonError}</p>
                  )}
                </div>
              )}
            </div>

            {/* Submit Action */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <Link
                to="/plugins"
                className="rounded-xl border border-slate-700 px-5 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
              >
                Zrušit
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:from-amber-400 hover:to-amber-500 active:scale-95 disabled:opacity-50 transition-all"
              >
                <PlusCircleIcon className="h-4 w-4" />
                <span>{submitting ? 'Odesílání...' : 'Odeslat plugin do schválení'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Side: Live Interactive Sandbox Preview (5 Cols, Sticky) */}
        <div className="lg:col-span-5 sticky top-24 space-y-4">
          <div className="rounded-3xl border border-amber-500/30 bg-slate-900/90 p-6 backdrop-blur-md shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Živý interaktivní náhled
                </h3>
              </div>
              <span className="text-[10px] text-slate-400 font-medium">
                Vyzkoušejte funkčnost
              </span>
            </div>

            <div className="max-h-[680px] overflow-y-auto pr-1">
              <PluginRenderer
                schema={schema}
                currentUserId="player_1"
                participants={[
                  { id: 'player_1', username: 'Vy (Hostitel)' },
                  { id: 'player_2', username: 'Klára' },
                ]}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

