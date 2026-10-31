import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link, createFileRoute } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Game } from '../types/api'
import type { PluginUiSchema, CreatePluginPayload } from '../types/plugin'
import { PLUGIN_TEMPLATES, type PluginTemplate } from '../lib/plugin-templates'
import { PluginRenderer } from '../components/plugins/PluginRenderer'
import { useAuth } from '../context/AuthContext'
import { PlusCircleIcon } from '../components/icons'

export const Route = createFileRoute('/plugins/new')({
  component: CreatePluginPage,
})

/* ========================================================================= */
/* Helper: Generate structured AI Prompt for ChatGPT / Claude / Gemini       */
/* ========================================================================= */

function buildAiPrompt(gameTitle: string, userDescription: string, selectedWidgets: string[]): string {
  const widgetsReq = selectedWidgets.length > 0
    ? `Požadované typy prvků:\n- ${selectedWidgets.join('\n- ')}`
    : ''

  const userReq = userDescription.trim()
    ? `Specifické požadavky a pravidla:\n${userDescription.trim()}`
    : 'Navrhni kompletního digitálního asistenta (počítadla, kostky, kola, časovače).'

  return `Jsi specializovaný vývojář herních pluginů pro českou deskoherní platformu Deskoverz.
Tvým úkolem je navrhnout a vygenerovat kompletní JSON konfiguraci pluginu pro deskovou hru: "${gameTitle}".

${userReq}
${widgetsReq}

--- SPECIFIKACE ROZHRANÍ DESKOVERZ ---
Výstupem musí být POUZE ČISTÝ, VALIDNÍ JSON (žádné úvodní texty, žádné závěrečné komentáře).

Podporované komponenty v poli "widgets":
1. "counter" (počítadlo bodů, surovin, mincí)
   - Parametry: id, type: "counter", label: string, description?: string, min?: number, max?: number, step?: number, defaultValue?: number, unit?: string, icon?: string ("🪙", "🏆", "❤️", "⚔️"), scope: "per_player" | "shared"
2. "dice_roller" (kostky pro stůl)
   - Parametry: id, type: "dice_roller", label: string, diceType: "d6" | "2d6" | "6d6" | "d20" | "d10", gameMode?: "standard" | "kcd_farkle", scope: "shared"
3. "timer" (časovač kola)
   - Parametry: id, type: "timer", label: string, durationSeconds: number, scope: "shared"
4. "track" (počítadlo kol nebo stupnice postupu)
   - Parametry: id, type: "track", label: string, min: number, max: number, step: number, defaultValue: number, unit?: string, milestones?: Array<{ value: number, label: string }>, scope: "shared"
5. "score_table" (tabulka skóre)
   - Parametry: id, type: "score_table", label: string, columns: Array<{ id: string, label: string }>, scope: "shared"
6. "rule_note" (text pravidel nebo nápověda)
   - Parametry: id, type: "rule_note", label: string, content: string, scope: "shared"

Požadovaný formát výsledného JSON souboru:
{
  "name": "Přesný název pluginu",
  "version": "1.0.0",
  "gameTitle": "${gameTitle}",
  "description": "Stručný a srozumitelný popis funkcí pluginu pro hráče",
  "uiSchema": {
    "layout": "grid",
    "columns": 2,
    "widgets": [
      // Zde vlož vhodné widgety podle pravidel hry
    ]
  },
  "defaultState": {}
}

Vygeneruj nyní kompletní validní JSON:`
}

/* ========================================================================= */
/* Helper: Parse & Validate uploaded JSON or pasted code                      */
/* ========================================================================= */

interface ParsedPluginResult {
  success: boolean
  error?: string
  data?: {
    name: string
    description: string
    version: string
    gameTitle?: string
    schema: PluginUiSchema
    defaultState?: Record<string, any>
  }
}

function parsePluginInput(rawInput: string): ParsedPluginResult {
  let cleaned = rawInput.trim()

  // Clean markdown code blocks if user copied ```json ... ```
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  }

  let parsed: any
  try {
    parsed = JSON.parse(cleaned)
  } catch (err: any) {
    return {
      success: false,
      error: `Soubor nebo text neobsahuje platný JSON formát (${err?.message || 'chyba syntaxe'}).`,
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { success: false, error: 'Kód pluginu musí být platný JSON objekt.' }
  }

  let extractedSchema: PluginUiSchema | null = null
  let extractedName = ''
  let extractedDesc = ''
  let extractedVersion = '1.0.0'
  let extractedGameTitle = ''
  let extractedDefaultState: Record<string, any> = {}

  if (parsed.uiSchema && Array.isArray(parsed.uiSchema.widgets)) {
    extractedSchema = parsed.uiSchema
    extractedName = parsed.name || ''
    extractedDesc = parsed.description || ''
    extractedVersion = parsed.version || '1.0.0'
    extractedGameTitle = parsed.gameTitle || ''
    extractedDefaultState = parsed.defaultState || {}
  } else if (Array.isArray(parsed.widgets)) {
    extractedSchema = parsed
    extractedName = parsed.title || parsed.name || ''
    extractedDesc = parsed.description || ''
  }

  if (!extractedSchema || !Array.isArray(extractedSchema.widgets) || extractedSchema.widgets.length === 0) {
    return {
      success: false,
      error: 'Plugin musí obsahovat alespoň jednu komponentu v poli "widgets" (např. counter, dice_roller, timer apod.).',
    }
  }

  return {
    success: true,
    data: {
      name: extractedName,
      description: extractedDesc,
      version: extractedVersion,
      gameTitle: extractedGameTitle,
      schema: extractedSchema,
      defaultState: extractedDefaultState,
    },
  }
}

/* ========================================================================= */
/* Main Page Component                                                       */
/* ========================================================================= */

function CreatePluginPage() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Creation mode: 'ai_wizard' (Recommended) vs 'manual_editor'
  const [creationMode, setCreationMode] = useState<'ai_wizard' | 'manual_editor'>('ai_wizard')

  // Loaded catalog games
  const [games, setGames] = useState<Game[]>([])
  const [loadingGames, setLoadingGames] = useState<boolean>(true)

  // Plugin Form Fields
  const [selectedGameId, setSelectedGameId] = useState<string>('')
  const [name, setName] = useState<string>('')
  const [description, setDescription] = useState<string>('')
  const [version, setVersion] = useState<string>('1.0.0')

  // Schema & default state
  const [schema, setSchema] = useState<PluginUiSchema>(PLUGIN_TEMPLATES[0].schema)
  const [defaultState, setDefaultState] = useState<Record<string, any>>({})
  const [jsonText, setJsonText] = useState<string>(
    JSON.stringify(PLUGIN_TEMPLATES[0].schema, null, 2)
  )
  const [jsonError, setJsonError] = useState<string | null>(null)
  const [manualTab, setManualTab] = useState<'visual' | 'code'>('visual')

  // AI Prompt Generator State
  const [aiGameTitle, setAiGameTitle] = useState<string>('Prší')
  const [aiUserIdea, setAiUserIdea] = useState<string>('')
  const [aiSelectedWidgets, setAiSelectedWidgets] = useState<string[]>([
    'Počítadlo bodů a kol pro každého hráče (counter)',
    'Hod herními kostkami (dice_roller)',
    'Časovač tahu (timer)',
  ])
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false)

  // File Upload & Paste State
  const [pasteCode, setPasteCode] = useState<string>('')
  const [isDragging, setIsDragging] = useState<boolean>(false)
  const [importSuccessMessage, setImportSuccessMessage] = useState<string | null>(null)
  const [importErrorMessage, setImportErrorMessage] = useState<string | null>(null)

  // Submission state
  const [submitting, setSubmitting] = useState<boolean>(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Fetch games from catalog on mount
  useEffect(() => {
    async function loadGames() {
      try {
        const gamesRes = await api.get<{ total?: number; games?: Game[] } | Game[]>('/games')
        const items = Array.isArray(gamesRes) ? gamesRes : (gamesRes?.games ?? [])
        setGames(items)
        if (items.length > 0) {
          setSelectedGameId(items[0].id)
          setAiGameTitle(items[0].title)
        }
      } catch (err) {
        console.error('Failed to load games:', err)
      } finally {
        setLoadingGames(false)
      }
    }
    loadGames()
  }, [])

  // When selectedGameId changes in the main select, sync aiGameTitle
  const handleGameSelectChange = (gameId: string) => {
    setSelectedGameId(gameId)
    const match = games.find((g) => g.id === gameId)
    if (match) {
      setAiGameTitle(match.title)
    }
  }

  // Generate current prompt string
  const currentPrompt = buildAiPrompt(aiGameTitle, aiUserIdea, aiSelectedWidgets)

  // Action: Copy AI prompt to clipboard
  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(currentPrompt)
      setCopiedPrompt(true)
      setTimeout(() => setCopiedPrompt(false), 3000)
    } catch {
      // Fallback
      setCopiedPrompt(true)
      setTimeout(() => setCopiedPrompt(false), 3000)
    }
  }

  // Toggle widget option in AI prompt
  const toggleAiWidget = (widgetLabel: string) => {
    setAiSelectedWidgets((prev) =>
      prev.includes(widgetLabel) ? prev.filter((w) => w !== widgetLabel) : [...prev, widgetLabel]
    )
  }

  // Process imported plugin data
  const applyImportedData = (data: NonNullable<ParsedPluginResult['data']>, sourceLabel: string) => {
    setImportErrorMessage(null)

    if (data.name) setName(data.name)
    if (data.description) setDescription(data.description)
    if (data.version) setVersion(data.version)
    if (data.schema) {
      setSchema(data.schema)
      setJsonText(JSON.stringify(data.schema, null, 2))
      setJsonError(null)
    }
    if (data.defaultState) {
      setDefaultState(data.defaultState)
    }

    // Try to auto-match target game from gameTitle
    if (data.gameTitle && games.length > 0) {
      const match = games.find(
        (g) =>
          g.title.toLowerCase().includes(data.gameTitle!.toLowerCase()) ||
          data.gameTitle!.toLowerCase().includes(g.title.toLowerCase())
      )
      if (match) {
        setSelectedGameId(match.id)
        setAiGameTitle(match.title)
      }
    }

    setImportSuccessMessage(
      `✓ Plugin „${data.name || 'Bez názvu'}“ byl úspěšně načten ze ${sourceLabel}! V pravém panelu si jej můžete ihned vyzkoušet.`
    )
    setTimeout(() => setImportSuccessMessage(null), 6000)
  }

  // Action: Handle file drop or selection
  const handleFileUpload = (file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const content = e.target?.result as string
      if (!content) return
      const result = parsePluginInput(content)
      if (result.success && result.data) {
        applyImportedData(result.data, `souboru (${file.name})`)
      } else {
        setImportErrorMessage(result.error || 'Soubor se nepodařilo zpracovat.')
      }
    }
    reader.readAsText(file)
  }

  // Action: Parse pasted code
  const handleApplyPastedCode = () => {
    if (!pasteCode.trim()) {
      setImportErrorMessage('Nejprve do pole vložte kód vygenerovaný od AI.')
      return
    }
    const result = parsePluginInput(pasteCode)
    if (result.success && result.data) {
      applyImportedData(result.data, 'vloženého kódu')
      setPasteCode('')
    } else {
      setImportErrorMessage(result.error || 'Vložený kód se nepodařilo zpracovat.')
    }
  }

  // Action: Download current plugin configuration as .json file
  const handleDownloadJson = () => {
    const payload = {
      name: name || 'Novy-herni-plugin',
      version: version || '1.0.0',
      gameTitle: games.find((g) => g.id === selectedGameId)?.title || aiGameTitle,
      description: description || '',
      uiSchema: schema,
      defaultState,
    }

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(name || 'plugin').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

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
      setAiGameTitle(matchedGame.title)
    }
  }

  // Manual JSON editor change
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
    } catch {
      setJsonError('Neplatný formát zápisu (chyba syntaxe).')
    }
  }

  // Manual Add Widget
  const handleAddWidget = (type: 'counter' | 'dice_roller' | 'timer' | 'track') => {
    const newWidgetId = `widget_${Date.now()}`
    let newWidget: any

    if (type === 'counter') {
      newWidget = {
        id: newWidgetId,
        type: 'counter',
        label: 'Počítadlo bodů',
        description: 'Sledování bodového skóre',
        defaultValue: 0,
        step: 1,
        unit: 'bodů',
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
        label: 'Časovač tahu',
        durationSeconds: 60,
        scope: 'shared',
      }
    } else {
      newWidget = {
        id: newWidgetId,
        type: 'track',
        label: 'Počítadlo kol',
        min: 1,
        max: 10,
        step: 1,
        defaultValue: 1,
        unit: '. kolo',
        scope: 'shared',
      }
    }

    const updatedSchema = {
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

  // Submit plugin to backend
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
      setFormError('Zadejte prosím název pluginu (např. po nahrání ze souboru).')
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
        defaultState,
      }

      await api.post('/plugins', payload)
      setSuccessMessage('Herní plugin byl úspěšně vytvořen a odeslán administrátorům do schvalovacího procesu!')

      setTimeout(() => {
        navigate({ to: '/plugins' })
      }, 1500)
    } catch (err: unknown) {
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
      {/* ─── Page Title & Breadcrumb ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
            <Link to="/plugins" className="hover:text-amber-400 transition-colors">
              Pluginy
            </Link>
            <span>/</span>
            <span className="text-amber-400">Tvůrce herního pluginu</span>
          </div>
          <h1 className="text-3xl font-black text-white mt-1">Vytvořit herní plugin</h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Nahrajte kód vytvořený umělou inteligencí nebo si nechte vygenerovat přesné zadání pro ChatGPT a Claude.
          </p>
        </div>

        {/* Creation Mode Switcher */}
        <div className="flex rounded-2xl bg-slate-900 border border-slate-800 p-1">
          <button
            type="button"
            onClick={() => setCreationMode('ai_wizard')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              creationMode === 'ai_wizard'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>🤖</span>
            <span>AI Asistent & Nahrání souboru</span>
          </button>
          <button
            type="button"
            onClick={() => setCreationMode('manual_editor')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
              creationMode === 'manual_editor'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>🛠️</span>
            <span>Ruční editor</span>
          </button>
        </div>
      </div>

      {/* ─── Feedback Alerts ─── */}
      {formError && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-medium text-rose-300 animate-in fade-in">
          {formError}
        </div>
      )}
      {successMessage && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs font-bold text-emerald-300 animate-in fade-in">
          ✓ {successMessage}
        </div>
      )}
      {importSuccessMessage && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs font-semibold text-emerald-300 animate-in fade-in">
          {importSuccessMessage}
        </div>
      )}
      {importErrorMessage && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-medium text-rose-300 animate-in fade-in">
          ⚠️ {importErrorMessage}
        </div>
      )}

      {/* ─── Split Screen Layout: Left Config/Upload, Right Live Tester ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Form & Tools (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* ============================================================== */}
          {/* MODE 1: AI WIZARD & FILE UPLOAD (RECOMMENDED)                  */}
          {/* ============================================================== */}
          {creationMode === 'ai_wizard' && (
            <div className="space-y-6">
              {/* STEP 1: AI Prompt Generator Box */}
              <div className="rounded-3xl border border-indigo-500/30 bg-slate-900/80 p-6 backdrop-blur-sm space-y-4 shadow-lg shadow-indigo-500/5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400 font-bold text-xs">
                      1
                    </span>
                    <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                      Zkopírovat zadání (prompt) pro AI
                    </h2>
                  </div>
                  <span className="rounded-full bg-indigo-500/15 border border-indigo-500/30 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-300">
                    ChatGPT / Claude / Gemini
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  Vyberte deskovou hru a popište, co má plugin umět. Systém připraví přesný prompt se specifikací rozhraní, díky kterému AI okamžitě vygeneruje funkční kód pluginu bez chyb.
                </p>

                {/* Target Game Select */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Pro jakou deskovou hru plugin tvoříte?
                  </label>
                  <select
                    value={selectedGameId}
                    onChange={(e) => handleGameSelectChange(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                  >
                    {loadingGames ? (
                      <option>Načítání her z katalogu...</option>
                    ) : (
                      games.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title} ({g.category || 'Desková hra'})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {/* Idea text */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Vaše představa o pluginu (vlastními slovy):
                  </label>
                  <input
                    type="text"
                    value={aiUserIdea}
                    onChange={(e) => setAiUserIdea(e.target.value)}
                    placeholder="Např. Počítadlo peněz pro každého hráče, bankovní trezor, kostky a časovač na 90s"
                    className="h-10 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                {/* Desired Widget Checkboxes */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Zaškrtněte požadované herní prvky:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      'Počítadlo bodů a surovin pro hráče (counter)',
                      'Herní kostky u stolu (dice_roller)',
                      'Časovač tahu (timer)',
                      'Počítadlo kol nebo herní stupnice (track)',
                      'Tabulka výsledků (score_table)',
                      'Přehled pravidel a nápověda (rule_note)',
                    ].map((w) => {
                      const isSelected = aiSelectedWidgets.includes(w)
                      return (
                        <button
                          key={w}
                          type="button"
                          onClick={() => toggleAiWidget(w)}
                          className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${
                            isSelected
                              ? 'bg-indigo-600 text-white shadow-sm'
                              : 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-white'
                          }`}
                        >
                          {isSelected ? '✓ ' : '+ '}
                          {w.split(' (')[0]}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Copy Prompt Button */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className={`flex items-center justify-center gap-2 w-full rounded-xl py-3 text-xs font-bold transition-all shadow-md active:scale-[0.98] ${
                      copiedPrompt
                        ? 'bg-emerald-600 text-white shadow-emerald-600/30'
                        : 'bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white shadow-indigo-600/20'
                    }`}
                  >
                    <span>{copiedPrompt ? '✓' : '📋'}</span>
                    <span>
                      {copiedPrompt
                        ? 'Prompt zkopírován do schránky! Vložte jej do ChatGPT nebo Claude'
                        : 'Zkopírovat hotový prompt pro AI do schránky'}
                    </span>
                  </button>
                </div>
              </div>

              {/* STEP 2: File Upload / Drag & Drop or Paste */}
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 backdrop-blur-sm space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 font-bold text-xs">
                    2
                  </span>
                  <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                    Nahrát vygenerovaný soubor s pluginem
                  </h2>
                </div>

                {/* Drag and Drop Zone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault()
                    setIsDragging(true)
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setIsDragging(false)
                    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                      handleFileUpload(e.dataTransfer.files[0])
                    }
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-dashed transition-all cursor-pointer text-center ${
                    isDragging
                      ? 'border-amber-400 bg-amber-500/10 scale-[1.01]'
                      : 'border-slate-700 bg-slate-950/60 hover:border-slate-600 hover:bg-slate-950'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,.txt"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleFileUpload(e.target.files[0])
                      }
                    }}
                    className="hidden"
                  />
                  <span className="text-3xl mb-2">📁</span>
                  <p className="text-xs font-bold text-white">
                    Přetáhněte sem soubor pluginu (.json)
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Nebo klikněte sem a vyberte soubor z počítače
                  </p>
                </div>

                {/* Direct Paste Alternative */}
                <div className="pt-2 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Nebo vložte kód od AI přímo ze schránky:</span>
                    {pasteCode && (
                      <button
                        type="button"
                        onClick={() => setPasteCode('')}
                        className="text-[11px] text-slate-500 hover:text-slate-300"
                      >
                        Vymazat
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={4}
                    value={pasteCode}
                    onChange={(e) => setPasteCode(e.target.value)}
                    placeholder="Vložte vygenerovaný JSON kód z ChatGPT nebo Claude (včetně případných ```json značek)..."
                    className="w-full font-mono text-xs rounded-xl border border-slate-700 bg-slate-950 p-3 text-slate-300 placeholder-slate-600 focus:border-amber-500 focus:outline-none resize-none"
                  />
                  <button
                    type="button"
                    disabled={!pasteCode.trim()}
                    onClick={handleApplyPastedCode}
                    className="flex items-center justify-center gap-1.5 w-full rounded-xl bg-slate-800 hover:bg-slate-700 py-2.5 text-xs font-semibold text-slate-200 transition-colors disabled:opacity-40"
                  >
                    <span>⚡</span>
                    <span>Načíst a zvalidovat vložený kód</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* MODE 2: MANUAL BUILDER & CODE EDITOR                           */}
          {/* ============================================================== */}
          {creationMode === 'manual_editor' && (
            <div className="space-y-6">
              {/* Quick Template Selector */}
              <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
                <span className="text-xs font-medium text-slate-400">Předpřipravené šablony:</span>
                <div className="flex flex-wrap gap-1.5">
                  {PLUGIN_TEMPLATES.map((tmpl) => (
                    <button
                      key={tmpl.id}
                      type="button"
                      onClick={() => handleApplyTemplate(tmpl)}
                      className="rounded-xl border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-amber-500 hover:text-white transition-all"
                    >
                      {tmpl.targetGameTitle}
                    </button>
                  ))}
                </div>
              </div>

              {/* Basic Information */}
              <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm space-y-4">
                <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                  Základní informace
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
                      className="h-10 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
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
                      className="h-10 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Target Game Select */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Cílová desková hra *
                  </label>
                  <select
                    required
                    value={selectedGameId}
                    onChange={(e) => handleGameSelectChange(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                  >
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
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Visual Builder / Raw JSON tabs */}
              <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                    Komponenty rozhraní
                  </h2>
                  <div className="flex rounded-xl bg-slate-800/80 p-1 border border-slate-700">
                    <button
                      type="button"
                      onClick={() => setManualTab('visual')}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                        manualTab === 'visual'
                          ? 'bg-amber-500 text-slate-950 shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Vizuální prvky
                    </button>
                    <button
                      type="button"
                      onClick={() => setManualTab('code')}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                        manualTab === 'code'
                          ? 'bg-amber-500 text-slate-950 shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Kód JSON
                    </button>
                  </div>
                </div>

                {manualTab === 'visual' ? (
                  <div className="space-y-4">
                    {/* Add widget buttons */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddWidget('counter')}
                        className="flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-slate-700"
                      >
                        <span>🪙</span>
                        <span>Počítadlo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddWidget('dice_roller')}
                        className="flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-slate-700"
                      >
                        <span>🎲</span>
                        <span>Kostky</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddWidget('timer')}
                        className="flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-slate-700"
                      >
                        <span>⏱️</span>
                        <span>Časovač</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddWidget('track')}
                        className="flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-slate-700"
                      >
                        <span>📊</span>
                        <span>Stupnice / Kolo</span>
                      </button>
                    </div>

                    {/* Widget List */}
                    <div className="space-y-2">
                      {schema.widgets.map((widget, idx) => (
                        <div
                          key={widget.id}
                          className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-2.5 text-xs"
                        >
                          <div>
                            <span className="font-bold text-white">{widget.label}</span>
                            <span className="text-slate-400 ml-2">({widget.type})</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveWidget(idx)}
                            className="text-slate-500 hover:text-rose-400 text-xs"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <textarea
                      rows={12}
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
            </div>
          )}

          {/* STEP 3: Final Details & Submit Bar */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 font-bold text-xs">
                3
              </span>
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Kontrola a odeslání do schvalovacího procesu
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-300">
              <div>
                <span className="text-slate-400">Název pluginu:</span>{' '}
                <strong className="text-white">{name || 'Zatím nevyplněno'}</strong>
              </div>
              <div>
                <span className="text-slate-400">Přiřazená hra:</span>{' '}
                <strong className="text-amber-400">
                  {games.find((g) => g.id === selectedGameId)?.title || 'Nevybrána'}
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
                title="Stáhnout konfigurační soubor .json pro zálohu"
              >
                <span>💾</span>
                <span>Stáhnout soubor pluginu (.json)</span>
              </button>

              <div className="flex items-center gap-2">
                <Link
                  to="/plugins"
                  className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  Zrušit
                </Link>

                <button
                  type="button"
                  disabled={submitting || !name.trim() || !selectedGameId}
                  onClick={handleSubmit}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:from-amber-400 hover:to-amber-500 active:scale-95 disabled:opacity-40 transition-all cursor-pointer"
                >
                  <PlusCircleIcon className="h-4 w-4" />
                  <span>{submitting ? 'Odesílání...' : 'Odeslat plugin ke schválení'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live Interactive Sandbox Preview (5 Cols, Sticky) */}
        <div className="lg:col-span-5 sticky top-24 space-y-4">
          <div className="rounded-3xl border border-amber-500/30 bg-slate-900/95 p-6 backdrop-blur-md shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Živý interaktivní náhled
                </h3>
              </div>
              <span className="text-[10px] text-slate-400 font-medium">
                Okamžitě testovatelné
              </span>
            </div>

            <p className="text-[11px] text-slate-400 leading-tight">
              Jakmile nahrajete soubor nebo vložíte kód od AI, zde můžete ihned otestovat funkčnost všech tlačítek, kostek a počítadel.
            </p>

            <div className="max-h-[680px] overflow-y-auto pr-1">
              <PluginRenderer
                schema={schema}
                state={defaultState}
                readOnly={false}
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
