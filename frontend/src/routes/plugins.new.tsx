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
        name: name || 'Moje Mini App',
        description: description || 'Interaktivní herní rozšíření',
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
/* Main Component                                                            */
/* ========================================================================= */

function CreatePluginPage() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Catalog games
  const [games, setGames] = useState<Game[]>([])
  const [loadingGames, setLoadingGames] = useState(true)

  // Form Fields
  const [selectedGameId, setSelectedGameId] = useState<string>('')
  const [name, setName] = useState<string>('')
  const [description, setDescription] = useState<string>('')
  const [version, setVersion] = useState<string>('1.0.0')
  const [htmlCode, setHtmlCode] = useState<string>(MINIAPP_TEMPLATES[0].html)

  // Tabs: 'prompt_generator' vs 'upload_code'
  const [activeTab, setActiveTab] = useState<'prompt_generator' | 'upload_code'>('prompt_generator')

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

  // Upload & Paste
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

  // Load a template
  const handleApplyTemplate = (tmpl: MiniAppTemplate) => {
    setHtmlCode(tmpl.html)
    setName(tmpl.name)
    setDescription(tmpl.description)
    setVersion(tmpl.version)
    const matchingGame = games.find((g) => g.title.toLowerCase().includes(tmpl.gameTitle.toLowerCase()))
    if (matchingGame) setSelectedGameId(matchingGame.id)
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
    if (res.data.name) setName(res.data.name)
    if (res.data.description) setDescription(res.data.description)
    if (res.data.version) setVersion(res.data.version)

    if (res.data.gameTitle) {
      const match = games.find((g) => g.title.toLowerCase().includes(res.data!.gameTitle!.toLowerCase()))
      if (match) setSelectedGameId(match.id)
    }

    setImportStatus({
      success: true,
      message: 'HTML kód Mini Appky byl úspěšně zvalidován.',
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

  // Submit plugin for admin approval
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAuthenticated) {
      navigate({ to: '/login' })
      return
    }

    if (!name.trim()) {
      setSubmitError('Zadejte název Mini Appky.')
      return
    }
    if (!selectedGameId) {
      setSubmitError('Vyberte deskovou hru.')
      return
    }
    if (!htmlCode.trim()) {
      setSubmitError('Mini Appka musí obsahovat zdrojový HTML kód.')
      return
    }

    try {
      setSubmitting(true)
      setSubmitError(null)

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

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Link to="/plugins" className="text-xs text-slate-400 hover:text-white">← Katalog pluginů</Link>
            <span className="text-slate-600">/</span>
            <span className="text-xs text-amber-400 font-bold uppercase tracking-wider">Mini App Studio</span>
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight mt-1">
            Vytvořit Mini Appku pro deskovou hru
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Navrhněte vlastní plnohodnotné herní rozšíření v HTML s libovolnou grafikou, animacemi a fázemi tahu.
          </p>
        </div>

        {/* Templates quick selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">Vzory:</span>
          {MINIAPP_TEMPLATES.map((tmpl) => (
            <button
              key={tmpl.id}
              type="button"
              onClick={() => handleApplyTemplate(tmpl)}
              className="rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 hover:text-white px-2.5 py-1 text-xs text-slate-300 transition-colors"
            >
              {tmpl.gameTitle}
            </button>
          ))}
        </div>
      </div>

      {/* Messages */}
      {submitSuccess && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-xs font-semibold text-emerald-300">
          ✓ {submitSuccess}
        </div>
      )}
      {submitError && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 text-xs font-semibold text-rose-300">
          ⚠️ {submitError}
        </div>
      )}

      {/* Single Column Form Container */}
      <div className="space-y-5">
        {/* Tab Selector */}
        <div className="flex rounded-xl bg-slate-900 border border-slate-800 p-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('prompt_generator')}
            className={`flex-1 py-2 rounded-lg font-semibold transition-all ${
              activeTab === 'prompt_generator'
                ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            🤖 Asistent pro AI prompt (ChatGPT / Claude)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('upload_code')}
            className={`flex-1 py-2 rounded-lg font-semibold transition-all ${
              activeTab === 'upload_code'
                ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            📄 Vložit / Nahrát HTML kód
          </button>
        </div>

        {/* TAB 1: AI Prompt Generator */}
        {activeTab === 'prompt_generator' && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
            <div className="space-y-1">
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                1. Vyberte hru a zadejte své nápady
              </span>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Generátor vytvoří přesnou specifikaci pro ChatGPT nebo Claude, která zajistí funkční kód Mini Appky s Deskoverz SDK.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                  Cílová desková hra
                </label>
                <select
                  value={aiGameTitle}
                  onChange={(e) => {
                    setAiGameTitle(e.target.value)
                    const g = games.find((item) => item.title === e.target.value)
                    if (g) setSelectedGameId(g.id)
                  }}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 px-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                >
                  {games.map((g) => (
                    <option key={g.id} value={g.title}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                  Požadované funkce
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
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
                        className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors text-[11px] ${
                          isChecked
                            ? 'border-amber-500/50 bg-amber-500/10 text-white'
                            : 'border-slate-800 bg-slate-950 text-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) setAiFeatures([...aiFeatures, feat])
                            else setAiFeatures(aiFeatures.filter((f) => f !== feat))
                          }}
                          className="rounded border-slate-700 text-amber-500 focus:ring-0 h-3 w-3"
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
                  placeholder="Např.: Chci 3 fáze: hod 6 kostkami, výběr bodovaných kombinací a možnost riskovat další hod. Po nule nastane zkáza..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none resize-none"
                />
              </div>

              <button
                type="button"
                onClick={handleCopyPrompt}
                className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 py-2.5 text-xs font-bold text-slate-950 shadow-md transition-all flex items-center justify-center gap-2"
              >
                <span>📋</span>
                <span>{copiedPrompt ? '✓ Prompt zkopírován do schránky!' : 'Zkopírovat prompt pro AI (ChatGPT / Claude)'}</span>
              </button>

              <p className="text-[10px] text-slate-500 text-center">
                Vložte prompt do ChatGPT nebo Claude a vygenerovaný HTML kód pak vložte do záložky „Vložit / Nahrát HTML kód“.
              </p>
            </div>
          </div>
        )}

        {/* TAB 2: Upload / Paste Code */}
        {activeTab === 'upload_code' && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
            <div className="space-y-1">
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                2. Nahrajte nebo vložte HTML kód
              </span>
              <p className="text-[11px] text-slate-400">
                Přetáhněte soubor .html nebo vložte kód přímo do textového pole.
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
                isDragging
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
                rows={6}
                value={pasteInput}
                onChange={(e) => setPasteInput(e.target.value)}
                placeholder="Vložte vygenerovaný <!DOCTYPE html>..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 font-mono text-xs text-white placeholder-slate-600 focus:border-amber-500 focus:outline-none resize-none"
              />
              <button
                type="button"
                onClick={() => handleProcessInput(pasteInput)}
                className="w-full rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 py-2 text-xs font-semibold text-slate-200 transition-colors"
              >
                Načíst HTML kód
              </button>
            </div>

            {/* Import status */}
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
          </div>
        )}

        {/* Form Fields: Metadata & Submission */}
        <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
          <span className="text-xs font-bold text-white uppercase tracking-wider block">
            3. Informace o Mini Appce pro schválení
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">Přiřazená hra</label>
              <select
                value={selectedGameId}
                onChange={(e) => setSelectedGameId(e.target.value)}
                disabled={loadingGames}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 px-3 text-xs text-white focus:border-amber-500 focus:outline-none disabled:opacity-50"
              >
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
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
            <label className="text-[11px] font-semibold text-slate-400 block mb-1">Název Mini Appky</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Např. KCD Farkle Kostky"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 px-3 text-xs text-white focus:border-amber-500 focus:outline-none"
            />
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

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 py-3 text-xs font-bold text-slate-950 shadow-md transition-all active:scale-95 disabled:opacity-50"
            >
              {submitting ? 'Odesílám ke schválení...' : '🚀 Odeslat Mini Appku ke schválení administrátorem'}
            </button>
            <p className="text-[10px] text-slate-500 text-center mt-2">
              Po odeslání Mini Appku zkontroluje administrátor v testovacím sandboxu před zařazením do katalogu.
            </p>
          </div>
        </form>
      </div>
    </div>
  )
}
