import { useState, useMemo } from 'react'
import type { Plugin } from '../../types/plugin'
import { MiniAppSandbox } from '../plugins/MiniAppSandbox'
import { analyzeMiniAppSecurity, type SecurityScanResult } from '../../lib/miniapp-security'
import { api, ApiError } from '../../lib/api'

export interface AdminPluginInspectModalProps {
  plugin: Plugin
  submittingAction: boolean
  onClose: () => void
  onApprove: (plugin: Plugin) => Promise<void>
  onOpenReject: (plugin: Plugin) => void
  onUpdatePlugin?: (updated: Plugin) => void
}

export function AdminPluginInspectModal({
  plugin,
  submittingAction,
  onClose,
  onApprove,
  onOpenReject,
  onUpdatePlugin,
}: AdminPluginInspectModalProps) {
  const [currentPlugin, setCurrentPlugin] = useState<Plugin>(plugin)
  const [inspectTab, setInspectTab] = useState<'preview' | 'security' | 'code'>('preview')
  const [copiedCode, setCopiedCode] = useState(false)
  const [simulatedTurnIndex, setSimulatedTurnIndex] = useState(0)
  const [liveInspectedState, setLiveInspectedState] = useState<Record<string, unknown>>({})

  // Editable code state
  const initialHtml = useMemo(() => (currentPlugin.uiSchema as { html?: string })?.html || '', [currentPlugin.id])
  const [editedHtml, setEditedHtml] = useState<string>(initialHtml)
  const [lastSavedHtml, setLastSavedHtml] = useState<string>(initialHtml)
  const [savingCode, setSavingCode] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const isDirty = editedHtml !== lastSavedHtml

  const simulatedPlayers = useMemo(
    () => [
      { id: 'admin_test_1', username: 'Testovací Hráč 1 (Host)', role: 'HOST' },
      { id: 'admin_test_2', username: 'Testovací Hráč 2', role: 'PLAYER' },
    ],
    []
  )

  // Live code being previewed & audited
  const inspectingHtml = editedHtml

  const securityScan: SecurityScanResult = useMemo(() => {
    return analyzeMiniAppSecurity(inspectingHtml)
  }, [inspectingHtml])

  const handleCopyCode = async () => {
    if (!inspectingHtml) return
    try {
      await navigator.clipboard.writeText(inspectingHtml)
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 2000)
    } catch {
      // ignore
    }
  }

  const handleDownloadCode = () => {
    if (!inspectingHtml) return
    const blob = new Blob([inspectingHtml], { type: 'text/html' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${currentPlugin.name.toLowerCase().replace(/[^a-z0-9]/gi, '_')}.html`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleSaveCode = async () => {
    try {
      setSavingCode(true)
      setSaveError(null)
      const res = await api.patch<{ message: string; plugin: Plugin }>(`/admin/plugins/${currentPlugin.id}`, {
        uiSchema: {
          ...(currentPlugin.uiSchema || {}),
          html: editedHtml,
        },
      })
      setCurrentPlugin(res.plugin)
      setLastSavedHtml(editedHtml)
      setSaveSuccess('Kód herního pluginu byl úspěšně uložen.')
      onUpdatePlugin?.(res.plugin)
      setTimeout(() => setSaveSuccess(null), 3500)
    } catch (err: unknown) {
      setSaveError(err instanceof ApiError ? err.message : 'Nepodařilo se uložit úpravy kódu.')
    } finally {
      setSavingCode(false)
    }
  }

  const handleRevertCode = () => {
    setEditedHtml(lastSavedHtml)
    setSaveError(null)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault()
      const textarea = e.currentTarget
      const start = textarea.selectionStart
      const end = textarea.selectionEnd
      const val = textarea.value
      textarea.value = val.substring(0, start) + '  ' + val.substring(end)
      textarea.selectionStart = textarea.selectionEnd = start + 2
      setEditedHtml(textarea.value)
    }
  }

  const handleCloseClick = () => {
    if (isDirty) {
      if (!window.confirm('V kódu máte neuložené změny. Opravdu chcete okno zavřít bez uložení?')) {
        return
      }
    }
    onClose()
  }

  const handleApproveClick = async () => {
    if (isDirty) {
      try {
        setSavingCode(true)
        const res = await api.patch<{ message: string; plugin: Plugin }>(`/admin/plugins/${currentPlugin.id}`, {
          uiSchema: {
            ...(currentPlugin.uiSchema || {}),
            html: editedHtml,
          },
        })
        setCurrentPlugin(res.plugin)
        setLastSavedHtml(editedHtml)
        onUpdatePlugin?.(res.plugin)
        await onApprove(res.plugin)
      } catch (err: unknown) {
        setSaveError(err instanceof ApiError ? err.message : 'Nepodařilo se uložit kód před schválením.')
      } finally {
        setSavingCode(false)
      }
    } else {
      await onApprove(currentPlugin)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm">
      <div className="relative flex flex-col h-[90vh] max-h-[880px] w-full max-w-5xl rounded-xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 bg-slate-950 shrink-0">
          <div className="flex items-center gap-3">
            <span className="font-bold text-white text-sm">{currentPlugin.name}</span>
            <span className="text-[10px] text-slate-500 font-mono">v{currentPlugin.version}</span>
            <span className="text-xs text-slate-400">({currentPlugin.game?.title || 'Hra'})</span>
            <span className="rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 px-1.5 py-0.2 text-[9px] font-bold">
              ⚡ Herní plugin
            </span>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded bg-slate-900 border border-slate-800 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setInspectTab('preview')}
                className={`px-3 py-1 rounded font-medium transition-colors ${
                  inspectTab === 'preview'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                🎮 Živý náhled & Test
              </button>

              <button
                type="button"
                onClick={() => setInspectTab('security')}
                className={`flex items-center gap-1 px-3 py-1 rounded font-medium transition-colors ${
                  inspectTab === 'security'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>🛡️</span>
                <span>Bezpečnostní audit</span>
                {securityScan.warnings.length > 0 && (
                  <span className="rounded-full bg-amber-400 text-slate-950 text-[9px] font-black h-3.5 w-3.5 flex items-center justify-center">
                    !
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setInspectTab('code')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded font-medium transition-colors ${
                  inspectTab === 'code'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>✏️</span>
                <span>Úprava kódu</span>
                {isDirty && (
                  <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" title="Neuložené změny" />
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={handleCloseClick}
              className="text-slate-400 hover:text-white text-sm px-1.5"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* TAB 1: Live Sandbox Preview */}
          {inspectTab === 'preview' && (
            <div className="space-y-3">
              {isDirty && (
                <div className="flex items-center justify-between rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-200">
                  <span>ℹ️ Testujete rozpracovanou verzi kódu. Pro trvalé uložení klikněte na „Uložit kód“.</span>
                  <button
                    type="button"
                    disabled={savingCode}
                    onClick={handleSaveCode}
                    className="rounded bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 transition-colors shadow-sm"
                  >
                    {savingCode ? 'Ukládám...' : '💾 Uložit kód'}
                  </button>
                </div>
              )}

              {/* Test Controls Bar */}
              <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">Simulace hráče:</span>
                  {simulatedPlayers.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSimulatedTurnIndex(idx)}
                      className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                        simulatedTurnIndex === idx
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {p.username}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-[11px] text-slate-500">
                    Aktivní tah: <strong className="text-white">{simulatedPlayers[simulatedTurnIndex].username}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSimulatedTurnIndex((prev) => (prev === 0 ? 1 : 0))}
                    className="rounded bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1 text-[11px]"
                  >
                    Přepnout tah ➔
                  </button>
                </div>
              </div>

              {/* Sandboxed Environment */}
              <div className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden">
                <MiniAppSandbox
                  html={inspectingHtml}
                  state={liveInspectedState}
                  onStateChange={(s) => setLiveInspectedState(s)}
                  minHeight={480}
                  participants={simulatedPlayers}
                  currentUserId={simulatedPlayers[simulatedTurnIndex].id}
                  activePlayerId={simulatedPlayers[simulatedTurnIndex].id}
                  isHost={simulatedTurnIndex === 0}
                  onNextTurn={() => setSimulatedTurnIndex((prev) => (prev === 0 ? 1 : 0))}
                />
              </div>

              {/* Live State Inspector */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-bold text-slate-300">Živý stav stolu (window.Deskoverz.state):</span>
                  <span className="font-mono text-slate-500">Synchronizace v reálném čase</span>
                </div>
                <pre className="font-mono text-[11px] text-emerald-400 bg-slate-900/80 rounded p-2 overflow-x-auto max-h-28">
                  {JSON.stringify(liveInspectedState, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 2: Security Audit Report */}
          {inspectTab === 'security' && (
            <div className="space-y-4">
              {isDirty && (
                <div className="flex items-center justify-between rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-200">
                  <span>ℹ️ Audit se provádí pro aktuálně rozpracovaný kód.</span>
                  <button
                    type="button"
                    disabled={savingCode}
                    onClick={handleSaveCode}
                    className="rounded bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 transition-colors shadow-sm"
                  >
                    {savingCode ? 'Ukládám...' : '💾 Uložit kód'}
                  </button>
                </div>
              )}

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">🛡️</span>
                    <h3 className="text-sm font-bold text-white">
                      Bezpečnostní analýza a kontrola oprávnění
                    </h3>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-bold ${
                      securityScan.rating === 'SECURE'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                    }`}
                  >
                    {securityScan.rating === 'SECURE' ? 'Zabezpečeno a izolováno' : 'Upozornění ke kontrole'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Každý herní plugin je spouštěn v přísně izolovaném kontejneru iframe. Zde je přehled bezpečnostních mechanismů pro tuto aplikaci.
                </p>
              </div>

              {/* Checklist */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {securityScan.checks.map((chk) => (
                  <div key={chk.title} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <span className={chk.status === 'PASS' ? 'text-emerald-400' : 'text-amber-400'}>
                        {chk.status === 'PASS' ? '✓' : 'ℹ️'}
                      </span>
                      <span>{chk.title}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{chk.description}</p>
                  </div>
                ))}
              </div>

              {/* External resources */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2 text-xs">
                <span className="font-bold text-white block">Externí načítané knihovny:</span>
                {securityScan.externalScripts.length === 0 ? (
                  <p className="text-slate-500 text-[11px]">Žádné externí skripty nejsou načítány.</p>
                ) : (
                  <div className="space-y-1">
                    {securityScan.externalScripts.map((src) => (
                      <div key={src} className="font-mono text-[11px] text-slate-300 bg-slate-900 rounded px-2 py-1 truncate">
                        {src}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Detected SDK calls */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2 text-xs">
                <span className="font-bold text-white block">Integrace s Deskoverz SDK:</span>
                {securityScan.detectedApis.length === 0 ? (
                  <p className="text-slate-500 text-[11px]">Nebylo detekováno žádné volání SDK.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {securityScan.detectedApis.map((apiName) => (
                      <span key={apiName} className="rounded bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 px-2 py-0.5 text-[11px] font-mono">
                        {apiName}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Warnings if any */}
              {securityScan.warnings.length > 0 && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-1 text-xs text-amber-200">
                  <span className="font-bold text-amber-400 block">Důležité poznámky pro správce:</span>
                  {securityScan.warnings.map((w) => (
                    <p key={w} className="text-[11px] leading-relaxed">• {w}</p>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Editable Source Code */}
          {inspectTab === 'code' && (
            <div className="h-full flex flex-col space-y-2.5">
              {/* Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-slate-300 font-mono text-[11px] font-bold truncate">
                    {currentPlugin.name.toLowerCase().replace(/[^a-z0-9]/gi, '_')}.html
                  </span>
                  {isDirty && (
                    <span className="rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 text-[10px] font-bold">
                      ● Neuložené změny
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isDirty && (
                    <button
                      type="button"
                      disabled={savingCode}
                      onClick={handleRevertCode}
                      className="rounded bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] text-slate-300 transition-colors"
                    >
                      Vrátit změny
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={savingCode || !isDirty}
                    onClick={handleSaveCode}
                    className="rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:hover:bg-amber-500 px-3 py-1 text-[11px] font-bold text-slate-950 transition-colors shadow-sm flex items-center gap-1.5"
                  >
                    <span>💾</span>
                    <span>{savingCode ? 'Ukládám...' : 'Uložit kód'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="rounded bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] text-slate-200 transition-colors"
                  >
                    {copiedCode ? '✓ Zkopírováno' : 'Kopírovat kód'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCode}
                    className="rounded bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] text-slate-200 transition-colors"
                  >
                    Stáhnout soubor
                  </button>
                </div>
              </div>

              {/* Status alerts */}
              {saveSuccess && (
                <div role="status" className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-3.5 py-2 text-xs font-semibold text-emerald-300 flex items-center justify-between shadow-sm">
                  <span>✓ {saveSuccess}</span>
                  <button type="button" onClick={() => setSaveSuccess(null)} className="text-emerald-400 hover:text-white">✕</button>
                </div>
              )}
              {saveError && (
                <div role="alert" className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2 text-xs font-semibold text-rose-300 flex items-center justify-between shadow-sm">
                  <span>⚠️ {saveError}</span>
                  <button type="button" onClick={() => setSaveError(null)} className="text-rose-400 hover:text-white">✕</button>
                </div>
              )}

              {/* Code Editor */}
              <div className="flex-1 flex flex-col min-h-[440px] rounded-xl border border-slate-800 bg-slate-950 overflow-hidden focus-within:border-amber-500/70 transition-colors">
                <textarea
                  value={editedHtml}
                  onChange={(e) => {
                    setEditedHtml(e.target.value)
                    if (saveError) setSaveError(null)
                  }}
                  onKeyDown={handleKeyDown}
                  spellCheck={false}
                  placeholder="Vložte nebo upravte HTML kód herního pluginu..."
                  className="flex-1 w-full p-3.5 font-mono text-xs text-slate-100 bg-transparent resize-none focus:outline-none leading-relaxed selection:bg-amber-500/30"
                />
                <div className="flex items-center justify-between border-t border-slate-900 bg-slate-950 px-3.5 py-2 text-[11px] text-slate-500 font-mono">
                  <span>
                    {editedHtml.split('\n').length} řádků · {editedHtml.length} znaků
                  </span>
                  <span>HTML · UTF-8 (Tab = 2 mezery)</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 px-4 py-2.5 bg-slate-950 shrink-0">
          <button
            type="button"
            onClick={handleCloseClick}
            className="rounded px-3 py-1.5 text-xs text-slate-400 hover:text-white"
          >
            Zavřít kontrolu
          </button>

          <div className="flex items-center gap-2">
            {isDirty && (
              <button
                type="button"
                disabled={savingCode}
                onClick={handleSaveCode}
                className="rounded px-3 py-1.5 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 shadow-sm transition-colors"
              >
                {savingCode ? 'Ukládám...' : '💾 Uložit kód'}
              </button>
            )}

            {currentPlugin.status !== 'REJECTED' && (
              <button
                type="button"
                disabled={submittingAction || savingCode}
                onClick={() => onOpenReject(currentPlugin)}
                className="rounded px-3 py-1.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/10 border border-rose-500/20"
              >
                Zamítnout
              </button>
            )}
            {currentPlugin.status !== 'APPROVED' && (
              <button
                type="button"
                disabled={submittingAction || savingCode}
                onClick={handleApproveClick}
                className="rounded px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-sm"
              >
                ✓ Schválit herní plugin
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
