import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link, createFileRoute } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Game } from '../types/api'
import { MINIAPP_TEMPLATES, type MiniAppTemplate } from '../lib/miniapp-templates'
import { useAuth } from '../context/AuthContext'

export const Route = createFileRoute('/plugins/new')({
  component: CreatePluginPage,
})

/* ========================================================================= */
/* Helper: Generate structured AI Prompt for Mini Apps                       */
/* ========================================================================= */

function buildMiniAppAiPrompt(gameTitle: string, userIdea: string, features: string[]): string {
  const featuresText = features.length > 0 ? `\nPožadované funkce:\n- ${features.join('\n- ')}` : ''
  const customReq = userIdea.trim() ? `\nPožadavky a herní logika:\n${userIdea.trim()}` : ''

  return `Jsi specializovaný vývojář interaktivních herních aplikací (Mini Apps) pro českou platformu deskových her Deskoverz.
Tvým úkolem je vytvořit kompletní, plně funkční a graficky působivou Mini App pro deskovou hru: "${gameTitle}".
${customReq}${featuresText}

--- TECHNICKÁ SPECIFIKACE MINI APP PRO DESKOVERZ ---
1. VÝSTUP MUSÍ BÝT POUZE ČISTÝ HTML SOUBOR (obsahující HTML, Tailwind CSS a JavaScript).
2. Pro styly použij Tailwind CSS:
   <script src="https://cdn.tailwindcss.com"></script>
3. Barevné schéma: tmavé téma (bg-slate-950, text-slate-100, akcenty amber-400 / emerald-400).
4. Rozhraní může obsahovat libovolné vícekrokové fáze (např. Fáze 1: Hod kostkami / lízání, Fáze 2: Výběr karet / akcí, Fáze 3: Vyhodnocení a skóre).

--- KOMUNIKACE S HERNÍM STOLEM (SDK window.Deskoverz) ---
Mini App běží u herního stolu a komunikuje s ostatními hráči přes objekt "window.Deskoverz":
- window.Deskoverz.state: aktuální sdílený stav hry (synchronizovaný mezi všemi hráči).
- window.Deskoverz.setState(novyStav): synchronizuje změnu stavu se všemi hráči u stolu v reálném čase.
- window.Deskoverz.nextTurn(): posune tah na dalšího hráče u stolu.
- window.Deskoverz.saveScore(score, isWinner): uloží konečné skóre nebo označí vítěze.
- window.Deskoverz.players: pole hráčů u stolu [{ id, username, role }].
- window.Deskoverz.activePlayerId: ID hráče, který je právě na tahu.
- window.Deskoverz.onStateChange(function(state) { ... }): poslech na změnu stavu od jiného hráče.
- window.Deskoverz.onTurnChange(function(activePlayerId) { ... }): poslech na změnu tahu.

Vygeneruj nyní kompletní validní HTML kód:`
}

/* ========================================================================= */
/* Helper: Parse & Validate uploaded HTML                                     */
/* ========================================================================= */

interface ParsedAppResult {
  success: boolean
  error?: string
  data?: {
    name: string
    description: string
    version: string
    gameTitle?: string
    html: string
  }
}

function parseMiniAppInput(rawInput: string): ParsedAppResult {
  let cleaned = rawInput.trim()

  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:html)?\s*/i, '').replace(/\s*```$/i, '').trim()
  }

  if (!cleaned) {
    return { success: false, error: 'Zadaný kód je prázdný.' }
  }

  // Parse HTML
  if (/<(!DOCTYPE|html|head|body|div|script)/i.test(cleaned)) {
    const titleMatch = /<title[^>]*>(.*?)<\/title>/i.exec(cleaned)
    const name = titleMatch ? titleMatch[1].trim() : ''

    const descMatch = /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i.exec(cleaned)
    const description = descMatch ? descMatch[1].trim() : ''

    const verMatch = /<meta[^>]+name=["']version["'][^>]+content=["']([^"']+)["']/i.exec(cleaned)
    const version = verMatch ? verMatch[1].trim() : '1.0.0'

    const gameMatch = /<meta[^>]+name=["']game["'][^>]+content=["']([^"']+)["']/i.exec(cleaned)
    const gameTitle = gameMatch ? gameMatch[1].trim() : ''

    return {
      success: true,
      data: {
        name: name || '',
        description: description || '',
        version: version || '1.0.0',
        gameTitle,
        html: cleaned,
      },
    }
  }

  return {
    success: false,
    error: 'Vložený obsah není platný HTML dokument. Ujistěte se, že kód obsahuje značky <!DOCTYPE html> nebo <html>.',
  }
}

/* ========================================================================= */
/* Main Component: 2-Step Mini App Creator                                   */
/* ========================================================================= */

function CreatePluginPage() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const nameInputRef = useRef<HTMLInputElement | null>(null)
  const gameSelectRef = useRef<HTMLSelectElement | null>(null)
  const codeTextareaRef = useRef<HTMLTextAreaElement | null>(null)

  // 2-step state
  const [currentStep, setCurrentStep] = useState<1 | 2>(1)

  // Catalog games
  const [games, setGames] = useState<Game[]>([])
  const [loadingGames, setLoadingGames] = useState(true)

  // Step 1: Form Fields (Metadata & Prompt inputs)
  const [selectedGameId, setSelectedGameId] = useState<string>('')
  const [name, setName] = useState<string>('')
  const [description, setDescription] = useState<string>('')
  const [version, setVersion] = useState<string>('1.0.0')

  // Validation errors
  const [fieldErrors, setFieldErrors] = useState<{ game?: string; name?: string; code?: string }>({})

  // AI Prompt Generator
  const [aiGameTitle, setAiGameTitle] = useState<string>('Kostky')
  const [aiIdea, setAiIdea] = useState<string>('')
  const [aiFeatures, setAiFeatures] = useState<string[]>([
    'Vícekrokové fáze tahu',
    'Házení kostkami s animací',
    'Počítadlo celkového skóre pro všechny hráče',
    'Automatické předávání tahu u stolu',
  ])
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  // Step 2: Upload & Paste Code
  const [htmlCode, setHtmlCode] = useState<string>(MINIAPP_TEMPLATES[0].html)
  const [pasteInput, setPasteInput] = useState<string>('')
  const [isDragging, setIsDragging] = useState(false)
  const [importStatus, setImportStatus] = useState<{ success: boolean; message: string } | null>(null)

  // Submission
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null)

  // Fetch games
  useEffect(() => {
    async function loadGames() {
      try {
        const res = await api.get<{ games?: Game[] } | Game[]>('/games')
        const items = Array.isArray(res) ? res : res.games ?? []
        setGames(items)
        if (items.length > 0) {
          setSelectedGameId(items[0].id)
          setAiGameTitle(items[0].title)
          setName(`${items[0].title} Mini App`)
        }
      } catch (err) {
        console.error(err)
      } finally {
        setLoadingGames(false)
      }
    }
    loadGames()
  }, [])

  // Sync game selection between prompt and metadata
  const handleSelectGame = (gameId: string) => {
    setSelectedGameId(gameId)
    if (fieldErrors.game && gameId) {
      setFieldErrors((prev) => ({ ...prev, game: undefined }))
      setSubmitError(null)
    }
    const g = games.find((item) => item.id === gameId)
    if (g) {
      setAiGameTitle(g.title)
      if (!name || name.endsWith('Mini App')) {
        setName(`${g.title} Mini App`)
        if (fieldErrors.name) {
          setFieldErrors((prev) => ({ ...prev, name: undefined }))
        }
      }
    }
  }

  // Load a template
  const handleApplyTemplate = (tmpl: MiniAppTemplate) => {
    setHtmlCode(tmpl.html)
    setName(tmpl.name)
    setDescription(tmpl.description)
    setVersion(tmpl.version)
    setFieldErrors({})
    setSubmitError(null)
    const matchingGame = games.find((g) => g.title.toLowerCase().includes(tmpl.gameTitle.toLowerCase()))
    if (matchingGame) {
      setSelectedGameId(matchingGame.id)
      setAiGameTitle(matchingGame.title)
    }
    setImportStatus({
      success: true,
      message: `Vzorová Mini App „${tmpl.name}“ byla úspěšně načtena.`,
    })
  }

  // Handle parse
  const handleProcessInput = (raw: string) => {
    const res = parseMiniAppInput(raw)
    if (!res.success || !res.data) {
      setImportStatus({ success: false, message: res.error || 'Chyba při zpracování kódu.' })
      return
    }

    setHtmlCode(res.data.html)
    if (fieldErrors.code) {
      setFieldErrors((prev) => ({ ...prev, code: undefined }))
      setSubmitError(null)
    }
    if (res.data.name && !name) setName(res.data.name)
    if (res.data.description && !description) setDescription(res.data.description)
    if (res.data.version) setVersion(res.data.version)

    if (res.data.gameTitle && !selectedGameId) {
      const match = games.find((g) => g.title.toLowerCase().includes(res.data!.gameTitle!.toLowerCase()))
      if (match) setSelectedGameId(match.id)
    }

    setImportStatus({
      success: true,
      message: 'HTML kód Mini Appky byl úspěšně zvalidován a připraven k odeslání.',
    })
  }

  // File upload
  const handleFileUpload = (file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      handleProcessInput(text)
    }
    reader.readAsText(file)
  }

  // Copy prompt
  const handleCopyPrompt = async () => {
    const prompt = buildMiniAppAiPrompt(aiGameTitle, aiIdea, aiFeatures)
    try {
      await navigator.clipboard.writeText(prompt)
      setCopiedPrompt(true)
      setTimeout(() => setCopiedPrompt(false), 2500)
    } catch {
      // ignore
    }
  }

  // Move to Step 2 with strict validation and auto-focus
  const handleProceedToStep2 = () => {
    const errs: { game?: string; name?: string } = {}

    if (!selectedGameId) {
      errs.game = 'Vyberte prosím deskovou hru ze seznamu.'
    }
    if (!name.trim()) {
      errs.name = 'Zadejte prosím název Mini Appky.'
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs)
      setSubmitError('Před pokračováním prosím doplňte chybějící údaje (zvýrazněno červeně).')
      if (errs.name && nameInputRef.current) {
        nameInputRef.current.focus()
        nameInputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } else if (errs.game && gameSelectRef.current) {
        gameSelectRef.current.focus()
        gameSelectRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
      return
    }

    setFieldErrors({})
    setSubmitError(null)
    setCurrentStep(2)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Submit plugin for admin approval
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAuthenticated) {
      navigate({ to: '/login' })
      return
    }

    const errs: { game?: string; name?: string; code?: string } = {}
    if (!selectedGameId) errs.game = 'Vyberte deskovou hru v 1. kroku.'
    if (!name.trim()) errs.name = 'Zadejte název Mini Appky v 1. kroku.'
    if (!htmlCode.trim()) errs.code = 'Nahrajte soubor .html nebo vložte HTML kód Mini Appky.'

    if (errs.game || errs.name) {
      setFieldErrors(errs)
      setSubmitError('V 1. kroku chybí povinné údaje.')
      setCurrentStep(1)
      return
    }

    if (errs.code) {
      setFieldErrors(errs)
      setSubmitError('Mini Appka musí obsahovat validní HTML kód.')
      codeTextareaRef.current?.focus()
      codeTextareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    try {
      setSubmitting(true)
      setSubmitError(null)
      setFieldErrors({})

      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        version: version.trim() || '1.0.0',
        gameId: selectedGameId,
        uiSchema: {
          html: htmlCode,
        },
        defaultState: {},
      }

      await api.post('/plugins', payload)
      setSubmitSuccess('Mini Appka byla úspěšně odeslána administrátorovi ke schválení.')
      setTimeout(() => {
        navigate({ to: '/plugins' })
      }, 2000)
    } catch (err: unknown) {
      setSubmitError(err instanceof ApiError ? err.message : 'Nepodařilo se odeslat Mini Appku ke schválení.')
    } finally {
      setSubmitting(false)
    }
  }

  const selectedGame = games.find((g) => g.id === selectedGameId)

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 space-y-6 pb-28">
      {/* Top Header / Bar */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <Link
          to="/plugins"
          onClick={(e) => {
            if ((name.trim() || description.trim()) && !window.confirm('Opravdu chcete odejít do katalogu? Rozpracovaná data budou ztracena.')) {
              e.preventDefault()
            }
          }}
          className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
        >
          <span className="text-sm">✕</span>
          <span className="font-medium">Katalog pluginů</span>
        </Link>

        {/* Templates quick selector */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-slate-500 hidden sm:inline">Vzory:</span>
          {MINIAPP_TEMPLATES.map((tmpl) => (
            <button
              key={tmpl.id}
              type="button"
              onClick={() => handleApplyTemplate(tmpl)}
              className="rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 hover:text-white px-2 py-0.5 text-[11px] text-slate-300 transition-colors"
            >
              {tmpl.gameTitle}
            </button>
          ))}
        </div>
      </div>

      {/* Modern Segmented Stepper (Figma mobile style) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-amber-400">
            Krok {currentStep} ze 2
          </span>
          <span className="text-slate-400 font-medium">
            {currentStep === 1 ? '1. Nápad & Parametry' : '2. Nahrání kódu & Odeslání'}
          </span>
        </div>

        {/* 2-Segment horizontal progress bar */}
        <div className="flex items-center gap-2">
          <div
            className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
              currentStep >= 1
                ? 'bg-amber-500 shadow-sm shadow-amber-500/40'
                : 'bg-slate-800'
            }`}
          />
          <div
            className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
              currentStep === 2
                ? 'bg-amber-500 shadow-sm shadow-amber-500/40'
                : 'bg-slate-800'
            }`}
          />
        </div>

        {/* Step Title Header */}
        <div className="pt-2">
          <h1 className="text-2xl font-black text-white tracking-tight">
            {currentStep === 1 ? 'Nápad & Informace' : 'Nahrání kódu'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {currentStep === 1
              ? 'Vyberte hru, vytvořte specifikaci pro AI a zadejte základní informace o Mini Appce.'
              : 'Nahrajte soubor .html nebo vložte kód a odešlete Mini Appku ke schválení administrátorem.'}
          </p>
        </div>
      </div>

      {/* Global Alerts */}
      {submitSuccess && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-xs font-semibold text-emerald-300 animate-in fade-in">
          ✓ {submitSuccess}
        </div>
      )}

      {/* =================================================================== */}
      {/* KROK 1: Nápad pro AI & Parametry Mini Appky                         */}
      {/* =================================================================== */}
      {currentStep === 1 && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* Section 1: AI Prompt Generator */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
            <div className="space-y-1">
              <span className="text-xs font-bold text-white uppercase tracking-wider block">
                1. Vyberte hru a zadejte své nápady
              </span>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Generátor vytvoří přesnou specifikaci pro ChatGPT nebo Claude, která zajistí funkční kód Mini Appky s Deskoverz SDK.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                  Cílová desková hra *
                </label>
                <select
                  ref={gameSelectRef}
                  value={selectedGameId}
                  onChange={(e) => handleSelectGame(e.target.value)}
                  disabled={loadingGames}
                  className={`w-full rounded-lg border py-2.5 px-3 text-xs text-white focus:outline-none disabled:opacity-50 transition-all ${
                    fieldErrors.game
                      ? 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/30'
                      : 'border-slate-700 bg-slate-950 focus:border-amber-500'
                  }`}
                >
                  <option value="">-- Vyberte deskovou hru --</option>
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
                {fieldErrors.game && (
                  <p className="text-[11px] font-semibold text-rose-400 mt-1.5 flex items-center gap-1 animate-in fade-in">
                    <span>⚠️</span>
                    <span>{fieldErrors.game}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                  Požadované funkce
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    'Vícekrokové fáze tahu',
                    'Házení kostkami s animací',
                    'Karetní přebíjení a lízání',
                    'Počítadlo celkového skóre',
                    'Časovač tahu',
                    'Zvukové efekty a konfety',
                  ].map((feat) => {
                    const isChecked = aiFeatures.includes(feat)
                    return (
                      <label
                        key={feat}
                        className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-xs transition-colors ${
                          isChecked
                            ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                            : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) setAiFeatures((prev) => [...prev, feat])
                            else setAiFeatures((prev) => prev.filter((f) => f !== feat))
                          }}
                          className="rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-0"
                        />
                        <span>{feat}</span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                  Vaše vlastní herní pravidla nebo mechaniky
                </label>
                <textarea
                  rows={3}
                  value={aiIdea}
                  onChange={(e) => setAiIdea(e.target.value)}
                  placeholder="Např: Chci 3 fáze: hod 6 kostkami, výběr bodovaných kombinací a možnost riskovat další hod. Po nule nastane zkáza..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-white placeholder-slate-600 focus:border-amber-500 focus:outline-none resize-none"
                />
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 text-xs font-bold text-slate-950 shadow transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  <span>{copiedPrompt ? '✓' : '📋'}</span>
                  <span>{copiedPrompt ? 'Zkopírováno do schránky!' : 'Zkopírovat prompt pro AI (ChatGPT / Claude)'}</span>
                </button>
                <p className="text-[10px] text-slate-500 text-center mt-1.5">
                  Vložte prompt do ChatGPT nebo Claude a vygenerovaný HTML kód pak nahrajete ve 2. kroku.
                </p>
              </div>
            </div>
          </div>

          {/* Section 2: Form Metadata */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
            <span className="text-xs font-bold text-white uppercase tracking-wider block">
              2. Informace o Mini Appce pro schválení
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-400 block mb-1">Přiřazená hra *</label>
                <select
                  value={selectedGameId}
                  onChange={(e) => handleSelectGame(e.target.value)}
                  disabled={loadingGames}
                  className={`w-full rounded-lg border py-2 px-3 text-xs text-white focus:outline-none disabled:opacity-50 transition-all ${
                    fieldErrors.game
                      ? 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/30'
                      : 'border-slate-700 bg-slate-950 focus:border-amber-500'
                  }`}
                >
                  <option value="">-- Vyberte deskovou hru --</option>
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
                {fieldErrors.game && (
                  <p className="text-[11px] font-semibold text-rose-400 mt-1 flex items-center gap-1">
                    <span>⚠️</span>
                    <span>{fieldErrors.game}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 block mb-1">Verze</label>
                <input
                  type="text"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="1.0.0"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 px-3 text-xs text-white font-mono focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                Název Mini Appky <span className="text-rose-400">*</span>
              </label>
              <input
                ref={nameInputRef}
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  if (fieldErrors.name && e.target.value.trim()) {
                    setFieldErrors((prev) => ({ ...prev, name: undefined }))
                    setSubmitError(null)
                  }
                }}
                required
                placeholder="Např. KCD Farkle Kostky"
                className={`w-full rounded-lg border py-2.5 px-3 text-xs text-white focus:outline-none transition-all ${
                  fieldErrors.name
                    ? 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/30 placeholder-rose-300'
                    : 'border-slate-700 bg-slate-950 focus:border-amber-500'
                }`}
              />
              {fieldErrors.name && (
                <p className="text-[11px] font-semibold text-rose-400 mt-1.5 flex items-center gap-1 animate-in fade-in">
                  <span>⚠️</span>
                  <span>{fieldErrors.name}</span>
                </p>
              )}
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">Popis funkcí pro hráče</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Vysvětlete stručně, co Mini Appka dělá..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none resize-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* KROK 2: Nahrání kódu & Potvrzení odeslání                           */}
      {/* =================================================================== */}
      {currentStep === 2 && (
        <form id="miniapp-submit-form" onSubmit={handleSubmit} className="space-y-5 animate-in fade-in duration-200">
          {/* Summary Box from Step 1 */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-lg shrink-0">
                ⚡
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white truncate">{name || 'Mini Appka'}</span>
                  <span className="text-[10px] text-slate-400 font-mono bg-slate-800 px-1.5 py-0.2 rounded">
                    v{version}
                  </span>
                  <span className="text-xs text-amber-400 font-medium">({selectedGame?.title || 'Hra'})</span>
                </div>
                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                  {description || 'Bez doplňujícího popisu'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className="rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white transition-colors shrink-0"
            >
              ✏️ Upravit informace
            </button>
          </div>

          {/* Upload & Paste Code Box */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
            <div className="space-y-1">
              <span className="text-xs font-bold text-white uppercase tracking-wider block">
                Nahrání zdrojového HTML kódu <span className="text-rose-400">*</span>
              </span>
              <p className="text-[11px] text-slate-400">
                Přetáhněte soubor .html z počítače nebo zkopírujte vygenerovaný kód do textového pole.
              </p>
            </div>

            {/* Drag & Drop Box */}
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setIsDragging(false)
                if (e.dataTransfer.files?.[0]) {
                  handleFileUpload(e.dataTransfer.files[0])
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed cursor-pointer transition-all ${
                fieldErrors.code
                  ? 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/30'
                  : isDragging
                  ? 'border-amber-400 bg-amber-500/10'
                  : 'border-slate-700 bg-slate-950/60 hover:border-slate-500'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".html"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.[0]) handleFileUpload(e.target.files[0])
                }}
              />
              <span className="text-2xl mb-1">📁</span>
              <span className="text-xs font-bold text-white">Přetáhněte sem soubor .html</span>
              <span className="text-[10px] text-slate-500 mt-0.5">nebo klikněte pro výběr z počítače</span>
            </div>

            {/* Direct Paste Textarea */}
            <div className="space-y-2">
              <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Nebo vložte HTML kód ze schránky (Ctrl+V):
              </label>
              <textarea
                ref={codeTextareaRef}
                rows={6}
                value={pasteInput}
                onChange={(e) => setPasteInput(e.target.value)}
                placeholder="Vložte vygenerovaný <!DOCTYPE html>..."
                className={`w-full rounded-xl border p-2.5 font-mono text-xs text-white placeholder-slate-600 focus:outline-none resize-none transition-all ${
                  fieldErrors.code
                    ? 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/30'
                    : 'border-slate-700 bg-slate-950 focus:border-amber-500'
                }`}
              />
              <button
                type="button"
                onClick={() => handleProcessInput(pasteInput)}
                className="w-full rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 py-2 text-xs font-semibold text-slate-200 transition-colors"
              >
                Načíst HTML kód
              </button>
            </div>

            {fieldErrors.code && (
              <p className="text-[11px] font-semibold text-rose-400 flex items-center gap-1 animate-in fade-in">
                <span>⚠️</span>
                <span>{fieldErrors.code}</span>
              </p>
            )}

            {/* Import Status Message */}
            {importStatus && (
              <div
                className={`rounded-xl p-3 text-xs border ${
                  importStatus.success
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                {importStatus.message}
              </div>
            )}

            {/* Loaded Code Details */}
            {htmlCode && (
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    <span className="font-semibold text-white">Připravený kód Mini Appky</span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">
                    {Math.round(htmlCode.length / 1024 * 10) / 10} KB • {htmlCode.split('\n').length} řádků
                  </span>
                </div>
                <pre className="font-mono text-[10px] text-slate-400 bg-slate-900/60 rounded p-2 overflow-x-auto max-h-24">
                  {htmlCode.slice(0, 300)}...
                </pre>
              </div>
            )}
          </div>
        </form>
      )}

      {/* =================================================================== */}
      {/* Sticky Bottom Actions Bar (With live visible validation alert)       */}
      {/* =================================================================== */}
      <div className="sticky bottom-4 z-30 space-y-2">
        {/* Real-time Alert Banner visible right above the action buttons */}
        {submitError && (
          <div className="bg-rose-950/90 border border-rose-500/50 rounded-xl p-3 px-4 text-xs font-semibold text-rose-200 flex items-center justify-between gap-2 shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom-2">
            <div className="flex items-center gap-2">
              <span className="text-base shrink-0">⚠️</span>
              <span>{submitError}</span>
            </div>
            <button
              type="button"
              onClick={() => setSubmitError(null)}
              className="text-rose-400 hover:text-white px-1.5 py-0.5 rounded text-sm transition-colors shrink-0"
              title="Zavřít upozornění"
            >
              ✕
            </button>
          </div>
        )}

        <div className="bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-2xl p-3 px-5 shadow-2xl flex items-center justify-between gap-4">
          {currentStep === 1 ? (
            <>
              <Link
                to="/plugins"
                onClick={(e) => {
                  if ((name.trim() || description.trim()) && !window.confirm('Opravdu chcete odejít do katalogu? Rozpracovaná data budou ztracena.')) {
                    e.preventDefault()
                  }
                }}
                className="text-xs font-semibold text-slate-400 hover:text-rose-400 transition-colors px-2 py-1.5"
              >
                Zrušit
              </Link>

              <button
                type="button"
                onClick={handleProceedToStep2}
                className="rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-7 py-2.5 text-xs shadow-md shadow-amber-500/20 flex items-center gap-2 active:scale-95 transition-all"
              >
                <span>Pokračovat</span>
                <span>➔</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setSubmitError(null)
                  setFieldErrors({})
                  setCurrentStep(1)
                }}
                className="text-xs font-semibold text-slate-400 hover:text-white transition-colors px-2 py-1.5 flex items-center gap-1.5"
              >
                <span>←</span>
                <span>Zpět</span>
              </button>

              <button
                type="submit"
                form="miniapp-submit-form"
                disabled={submitting || !htmlCode.trim()}
                className="rounded-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold px-7 py-2.5 text-xs shadow-lg shadow-amber-500/20 flex items-center gap-2 active:scale-95 transition-all disabled:opacity-50"
              >
                <span>{submitting ? 'Odesílám...' : 'Odeslat ke schválení'}</span>
                <span>➔</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
