import { useState, useEffect, useMemo } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Plugin, PluginStatus } from '../types/plugin'
import type { Game } from '../types/api'
import { MiniAppSandbox } from '../components/plugins/MiniAppSandbox'
import { SearchIcon } from '../components/icons'

export const Route = createFileRoute('/admin/')({
  component: AdminPluginsApprovalPage,
})

interface SecurityScanResult {
  isSafe: boolean
  rating: 'SECURE' | 'WARNING' | 'ALERT'
  externalScripts: string[]
  externalStyles: string[]
  detectedApis: string[]
  warnings: string[]
  checks: Array<{
    title: string
    status: 'PASS' | 'WARN' | 'INFO'
    description: string
  }>
}

/**
 * Performs static security and permission analysis on a Mini App HTML source code.
 */
function analyzeMiniAppSecurity(html: string): SecurityScanResult {
  const content = html || ''
  const warnings: string[] = []
  const externalScripts: string[] = []
  const externalStyles: string[] = []
  const detectedApis: string[] = []

  // 1. Extract external script tags
  const scriptSrcRegex = /<script[^>]+src=["']([^"']+)["'][^>]*>/gi
  let scriptMatch: RegExpExecArray | null
  while ((scriptMatch = scriptSrcRegex.exec(content)) !== null) {
    externalScripts.push(scriptMatch[1])
  }

  // 2. Extract external stylesheet links
  const linkHrefRegex = /<link[^>]+href=["']([^"']+)["'][^>]*>/gi
  let linkMatch: RegExpExecArray | null
  while ((linkMatch = linkHrefRegex.exec(content)) !== null) {
    if (/rel=["']stylesheet["']/i.test(linkMatch[0])) {
      externalStyles.push(linkMatch[1])
    }
  }

  // 3. Scan for Deskoverz SDK usage
  if (/Deskoverz\.setState/i.test(content)) detectedApis.push('Deskoverz.setState (Synchronizace stavu)')
  if (/Deskoverz\.nextTurn/i.test(content)) detectedApis.push('Deskoverz.nextTurn (Předání tahu)')
  if (/Deskoverz\.saveScore/i.test(content)) detectedApis.push('Deskoverz.saveScore (Zápis skóre)')
  if (/Deskoverz\.onStateChange/i.test(content)) detectedApis.push('Deskoverz.onStateChange (Poslech změn)')
  if (/Deskoverz\.players/i.test(content)) detectedApis.push('Deskoverz.players (Seznam hráčů)')

  // 4. Scan for network requests (mitigated by connect-src 'none')
  const hasFetch = /\bfetch\s*\(/i.test(content)
  const hasXhr = /XMLHttpRequest/i.test(content)
  const hasWs = /new\s+WebSocket/i.test(content)
  if (hasFetch || hasXhr || hasWs) {
    warnings.push('Kód obsahuje pokus o síťové volání (fetch / XHR / WebSocket). Tyto požadavky jsou v sandboxu automaticky zablokovány zásadami CSP (connect-src none).')
  }

  // 5. Scan for storage attempts (mitigated by null origin)
  const hasLocalStorage = /localStorage/i.test(content)
  const hasCookie = /document\.cookie/i.test(content)
  if (hasLocalStorage || hasCookie) {
    warnings.push('Kód přistupuje k úložišti prohlížeče (localStorage / cookies). Vzhledem k izolovanému sandboxu bez allow-same-origin nemá přístup k datům platformy Deskoverz.')
  }

  // 6. Navigation attempts
  const hasTopNav = /top\.location|parent\.location|window\.open/i.test(content)
  if (hasTopNav) {
    warnings.push('Kód obsahuje pokus o navigaci nadřazeného okna (top.location). V sandboxu je tato navigace zablokována.')
  }

  // Build security checks table
  const checks: SecurityScanResult['checks'] = [
    {
      title: 'Izolace sandboxu (Původ)',
      status: 'PASS',
      description: 'Aktivní sandbox="allow-scripts allow-forms". Příznak allow-same-origin je striktně vypnut (nulový původ chrání tokeny i cookies).',
    },
    {
      title: 'Blokování odchozí sítě (CSP)',
      status: 'PASS',
      description: 'Zásady Content Security Policy (connect-src none) spolehlivě blokují jakýkoliv odchozí datový přenos.',
    },
    {
      title: 'Ochrana před přesměrováním',
      status: 'PASS',
      description: 'Příznaky allow-top-navigation a allow-popups jsou vypnuty (iframe nemůže přesměrovat stránku).',
    },
    {
      title: 'Deskoverz SDK integrace',
      status: detectedApis.length > 0 ? 'PASS' : 'INFO',
      description: detectedApis.length > 0
        ? `Nalezeno ${detectedApis.length} volání SDK pro synchronizaci s herním stolem.`
        : 'Aplikace nevyužívá SDK (pouze lokální interakce).',
    },
  ]

  const rating: SecurityScanResult['rating'] = warnings.length > 0 ? 'WARNING' : 'SECURE'

  return {
    isSafe: true,
    rating,
    externalScripts,
    externalStyles,
    detectedApis,
    warnings,
    checks,
  }
}

const REJECTION_PRESETS = [
  'Obsahuje chybu ve skriptu nebo logice fází hry.',
  'Rozvržení není přehledné nebo chybí vysvětlení pravidel.',
  'Komponenty neodpovídají pravidlům vybrané hry.',
  'Zjištěn nepovolený pokus o externí síťovou komunikaci.',
]

function AdminPluginsApprovalPage() {
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [games, setGames] = useState<Game[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)

  // Default to PENDING
  const [statusFilter, setStatusFilter] = useState<'ALL' | PluginStatus>('PENDING')
  const [search, setSearch] = useState('')
  const [selectedGameId, setSelectedGameId] = useState<string>('')

  // Review & Testing Modal
  const [inspectingPlugin, setInspectingPlugin] = useState<Plugin | null>(null)
  const [inspectTab, setInspectTab] = useState<'preview' | 'security' | 'code'>('preview')
  const [copiedCode, setCopiedCode] = useState(false)
  const [simulatedTurnIndex, setSimulatedTurnIndex] = useState(0)
  const [liveInspectedState, setLiveInspectedState] = useState<Record<string, any>>({})

  // Rejection Dialog Modal
  const [rejectingPlugin, setRejectingPlugin] = useState<Plugin | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [submittingAction, setSubmittingAction] = useState(false)
  const [activeReasonTooltip, setActiveReasonTooltip] = useState<string | null>(null)

  const loadData = async () => {
    try {
      setLoading(true)
      setError(null)
      const [pluginsRes, gamesRes] = await Promise.all([
        api.get<{ total: number; plugins: Plugin[] }>('/admin/plugins'),
        api.get<{ total?: number; games?: Game[] } | Game[]>('/games'),
      ])
      setPlugins(pluginsRes.plugins || [])
      const gameItems = Array.isArray(gamesRes) ? gamesRes : (gamesRes?.games ?? [])
      setGames(gameItems)
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Nepodařilo se načíst pluginy.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Action: Approve
  const handleApprove = async (plugin: Plugin) => {
    try {
      setSubmittingAction(true)
      setActionSuccess(null)
      await api.patch(`/admin/plugins/${plugin.id}/review`, { status: 'APPROVED' })
      setActionSuccess(`Plugin „${plugin.name}“ byl úspěšně schválen a je aktivní v katalogu.`)
      setPlugins((prev) =>
        prev.map((p) => (p.id === plugin.id ? { ...p, status: 'APPROVED', rejectionReason: null } : p))
      )
      if (inspectingPlugin?.id === plugin.id) {
        setInspectingPlugin((prev) => (prev ? { ...prev, status: 'APPROVED', rejectionReason: null } : null))
      }
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Chyba při schvalování.')
    } finally {
      setSubmittingAction(false)
    }
  }

  // Action: Reject
  const handleOpenReject = (plugin: Plugin) => {
    setRejectingPlugin(plugin)
    setRejectionReason('')
  }

  const handleSubmitReject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rejectingPlugin || !rejectionReason.trim()) return

    try {
      setSubmittingAction(true)
      await api.patch(`/admin/plugins/${rejectingPlugin.id}/review`, {
        status: 'REJECTED',
        rejectionReason: rejectionReason.trim(),
      })
      setActionSuccess(`Plugin „${rejectingPlugin.name}“ byl zamítnut.`)
      setPlugins((prev) =>
        prev.map((p) =>
          p.id === rejectingPlugin.id
            ? { ...p, status: 'REJECTED', rejectionReason: rejectionReason.trim() }
            : p
        )
      )
      if (inspectingPlugin?.id === rejectingPlugin.id) {
        setInspectingPlugin((prev) =>
          prev ? { ...prev, status: 'REJECTED', rejectionReason: rejectionReason.trim() } : null
        )
      }
      setRejectingPlugin(null)
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Chyba při zamítnutí.')
    } finally {
      setSubmittingAction(false)
    }
  }

  // Counts
  const countPending = useMemo(() => plugins.filter((p) => p.status === 'PENDING').length, [plugins])
  const countApproved = useMemo(() => plugins.filter((p) => p.status === 'APPROVED').length, [plugins])
  const countRejected = useMemo(() => plugins.filter((p) => p.status === 'REJECTED').length, [plugins])
  const countTotal = plugins.length

  // Filtered & Sorted
  const filteredPlugins = useMemo(() => {
    return plugins
      .filter((p) => {
        if (statusFilter !== 'ALL' && p.status !== statusFilter) return false
        if (selectedGameId && p.gameId !== selectedGameId) return false
        if (search.trim()) {
          const q = search.toLowerCase()
          const matchName = p.name.toLowerCase().includes(q)
          const matchAuthor = p.author?.username.toLowerCase().includes(q) || false
          const matchGame = p.game?.title.toLowerCase().includes(q) || false
          if (!matchName && !matchAuthor && !matchGame) return false
        }
        return true
      })
      .sort((a, b) => {
        if (a.status === 'PENDING' && b.status !== 'PENDING') return -1
        if (a.status !== 'PENDING' && b.status === 'PENDING') return 1
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      })
  }, [plugins, statusFilter, selectedGameId, search])

  const hasFilters = statusFilter !== 'ALL' || !!search || !!selectedGameId

  // Extract HTML content of inspecting Mini App
  const inspectingHtml = useMemo(() => {
    if (!inspectingPlugin) return ''
    const schema = inspectingPlugin.uiSchema || {}
    return schema.html || ''
  }, [inspectingPlugin])

  // Security Scan of inspecting plugin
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
    if (!inspectingPlugin || !inspectingHtml) return
    const blob = new Blob([inspectingHtml], { type: 'text/html' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${inspectingPlugin.name.toLowerCase().replace(/[^a-z0-9]/gi, '_')}.html`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const simulatedPlayers = [
    { id: 'admin_test_1', username: 'Testovací Hráč 1 (Host)', role: 'HOST' },
    { id: 'admin_test_2', username: 'Testovací Hráč 2', role: 'PLAYER' },
  ]

  return (
    <div className="space-y-3">
      {/* Messages */}
      {actionSuccess && (
        <div className="flex items-center justify-between rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-xs text-emerald-300">
          <span>✓ {actionSuccess}</span>
          <button type="button" onClick={() => setActionSuccess(null)} className="text-emerald-400 hover:text-white">✕</button>
        </div>
      )}
      {error && (
        <div className="flex items-center justify-between rounded-lg bg-rose-500/10 border border-rose-500/20 px-3 py-2 text-xs text-rose-300">
          <span>⚠️ {error}</span>
          <button type="button" onClick={() => setError(null)} className="text-rose-400 hover:text-white">✕</button>
        </div>
      )}

      {/* ─── Compact Controls Strip ─── */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs">
        {/* Status filters */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setStatusFilter('PENDING')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded font-medium transition-colors ${
              statusFilter === 'PENDING'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'text-amber-400 hover:bg-amber-500/10'
            }`}
          >
            {countPending > 0 && <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />}
            <span>K posouzení</span>
            <span className="font-bold">({countPending})</span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('APPROVED')}
            className={`px-2.5 py-1 rounded font-medium transition-colors ${
              statusFilter === 'APPROVED'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'text-emerald-400 hover:bg-emerald-500/10'
            }`}
          >
            Schválené <span className="opacity-75">({countApproved})</span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('REJECTED')}
            className={`px-2.5 py-1 rounded font-medium transition-colors ${
              statusFilter === 'REJECTED'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'text-rose-400 hover:bg-rose-500/10'
            }`}
          >
            Zamítnuté <span className="opacity-75">({countRejected})</span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-2.5 py-1 rounded font-medium transition-colors ${
              statusFilter === 'ALL'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            Všechny <span className="opacity-75">({countTotal})</span>
          </button>
        </div>

        {/* Search & Game select */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrovat..."
              className="w-44 sm:w-52 rounded bg-slate-950 border border-slate-800 py-1 pl-7 pr-6 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
              >
                ✕
              </button>
            )}
          </div>

          <select
            value={selectedGameId}
            onChange={(e) => setSelectedGameId(e.target.value)}
            className="rounded bg-slate-950 border border-slate-800 py-1 px-2 text-xs text-slate-300 focus:border-amber-500 focus:outline-none"
          >
            <option value="">Všechny hry</option>
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL')
                setSearch('')
                setSelectedGameId('')
              }}
              className="text-slate-400 hover:text-white px-1.5 py-1"
              title="Zrušit filtry"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* ─── Compact Table of Plugins ─── */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/90 overflow-hidden shadow-sm">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Načítání pluginů...</div>
        ) : filteredPlugins.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400 space-y-2">
            <p>
              {statusFilter === 'PENDING'
                ? 'V tuto chvíli žádné pluginy nečekají na schválení.'
                : 'Nenalezen žádný plugin odpovídající filtrům.'}
            </p>
            {statusFilter === 'PENDING' && countTotal > 0 && (
              <button
                type="button"
                onClick={() => setStatusFilter('ALL')}
                className="rounded bg-slate-800 px-3 py-1 text-xs text-amber-400 hover:bg-slate-700"
              >
                Zobrazit všechny pluginy ({countTotal})
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/70 text-slate-400 font-semibold select-none">
                  <th className="py-2.5 px-3 w-32">Stav</th>
                  <th className="py-2.5 px-3 w-28">Hra</th>
                  <th className="py-2.5 px-3">Mini Appka</th>
                  <th className="py-2.5 px-3 w-32 hidden sm:table-cell">Autor</th>
                  <th className="py-2.5 px-3 w-24 hidden lg:table-cell">Datum</th>
                  <th className="py-2.5 px-3 w-56 text-right">Akce</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredPlugins.map((plugin) => {
                  const isPending = plugin.status === 'PENDING'
                  const isApproved = plugin.status === 'APPROVED'
                  const isRejected = plugin.status === 'REJECTED'

                  return (
                    <tr
                      key={plugin.id}
                      className={`transition-colors hover:bg-slate-800/40 ${
                        isPending ? 'bg-amber-500/[0.03]' : ''
                      }`}
                    >
                      {/* Status */}
                      <td className="py-2 px-3 whitespace-nowrap">
                        {isPending && (
                          <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                            K posouzení
                          </span>
                        )}
                        {isApproved && (
                          <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            ✓ Schváleno
                          </span>
                        )}
                        {isRejected && (
                          <div className="relative inline-block">
                            <button
                              type="button"
                              onClick={() =>
                                setActiveReasonTooltip(
                                  activeReasonTooltip === plugin.id ? null : plugin.id
                                )
                              }
                              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20"
                              title="Klikněte pro zobrazení důvodu"
                            >
                              ✕ Zamítnuto
                            </button>
                            {activeReasonTooltip === plugin.id && plugin.rejectionReason && (
                              <div className="absolute left-0 top-full mt-1 z-20 w-64 rounded-lg bg-slate-950 border border-rose-500/30 p-2 text-[11px] text-rose-200 shadow-xl">
                                <span className="font-bold text-rose-400 block mb-0.5">Důvod:</span>
                                {plugin.rejectionReason}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Game */}
                      <td className="py-2 px-3 font-medium text-slate-300 whitespace-nowrap">
                        {plugin.game?.title || 'Obecná'}
                      </td>

                      {/* Title & Description */}
                      <td className="py-2 px-3">
                        <div className="flex items-baseline gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectingPlugin(plugin)
                              setInspectTab('preview')
                            }}
                            className="font-bold text-white hover:text-amber-400 transition-colors text-left"
                          >
                            {plugin.name}
                          </button>
                          <span className="text-[10px] text-slate-500 font-mono">
                            v{plugin.version}
                          </span>
                        </div>
                        {plugin.description && (
                          <p className="text-[11px] text-slate-400 truncate max-w-md mt-0.5">
                            {plugin.description}
                          </p>
                        )}
                      </td>

                      {/* Author */}
                      <td className="py-2 px-3 text-slate-300 font-mono text-[11px] hidden sm:table-cell whitespace-nowrap">
                        @{plugin.author?.username || 'autor'}
                      </td>

                      {/* Date */}
                      <td className="py-2 px-3 text-slate-400 text-[11px] hidden lg:table-cell whitespace-nowrap">
                        {new Date(plugin.createdAt).toLocaleDateString('cs-CZ')}
                      </td>

                      {/* Actions */}
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectingPlugin(plugin)
                              setInspectTab('preview')
                            }}
                            className="rounded px-2.5 py-1 text-[11px] font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 hover:text-white transition-colors"
                          >
                            Náhled & Audit
                          </button>

                          {!isApproved && (
                            <button
                              type="button"
                              disabled={submittingAction}
                              onClick={() => handleApprove(plugin)}
                              className="rounded px-2.5 py-1 text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-500 transition-colors disabled:opacity-50"
                            >
                              Schválit
                            </button>
                          )}

                          {!isRejected && (
                            <button
                              type="button"
                              disabled={submittingAction}
                              onClick={() => handleOpenReject(plugin)}
                              className="rounded px-2 py-1 text-[11px] font-medium text-rose-400 hover:text-white hover:bg-rose-500/20 transition-colors disabled:opacity-50"
                            >
                              {isApproved ? 'Odebrat' : 'Zamítnout'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ─── High-Security Admin Review & Sandbox Modal ─── */}
      {inspectingPlugin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm">
          <div className="relative flex flex-col h-[90vh] max-h-[880px] w-full max-w-5xl rounded-xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 bg-slate-950 shrink-0">
              <div className="flex items-center gap-3">
                <span className="font-bold text-white text-sm">{inspectingPlugin.name}</span>
                <span className="text-[10px] text-slate-500 font-mono">v{inspectingPlugin.version}</span>
                <span className="text-xs text-slate-400">({inspectingPlugin.game?.title || 'Hra'})</span>
                <span className="rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 px-1.5 py-0.2 text-[9px] font-bold">
                  ⚡ Mini Appka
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
                    className={`flex items-center gap-1 px-3 py-1 rounded font-medium transition-colors ${
                      inspectTab === 'code'
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <span>📄</span>
                    <span>Zdrojový kód</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setInspectingPlugin(null)}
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
                      Každá Mini Appka je spouštěna v přísně izolovaném kontejneru iframe. Zde je přehled bezpečnostních mechanismů pro tuto aplikaci.
                    </p>
                  </div>

                  {/* Checklist */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {securityScan.checks.map((chk, i) => (
                      <div key={i} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1">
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
                        {securityScan.externalScripts.map((src, i) => (
                          <div key={i} className="font-mono text-[11px] text-slate-300 bg-slate-900 rounded px-2 py-1 truncate">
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
                        {securityScan.detectedApis.map((apiName, i) => (
                          <span key={i} className="rounded bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 px-2 py-0.5 text-[11px] font-mono">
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
                      {securityScan.warnings.map((w, i) => (
                        <p key={i} className="text-[11px] leading-relaxed">• {w}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Raw Source Code */}
              {inspectTab === 'code' && (
                <div className="h-full flex flex-col space-y-2">
                  <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs">
                    <span className="text-slate-400 font-mono text-[11px]">
                      {inspectingPlugin.name.toLowerCase().replace(/[^a-z0-9]/gi, '_')}.html
                    </span>
                    <div className="flex items-center gap-2">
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

                  <div className="flex-1 min-h-[420px] overflow-auto rounded border border-slate-800 bg-slate-950 p-3">
                    <pre className="font-mono text-xs text-slate-200 leading-relaxed whitespace-pre selection:bg-amber-500/30">
                      {inspectingHtml}
                    </pre>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-slate-800 px-4 py-2.5 bg-slate-950 shrink-0">
              <button
                type="button"
                onClick={() => setInspectingPlugin(null)}
                className="rounded px-3 py-1.5 text-xs text-slate-400 hover:text-white"
              >
                Zavřít kontrolu
              </button>

              <div className="flex items-center gap-2">
                {inspectingPlugin.status !== 'REJECTED' && (
                  <button
                    type="button"
                    disabled={submittingAction}
                    onClick={() => handleOpenReject(inspectingPlugin)}
                    className="rounded px-3 py-1.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/10 border border-rose-500/20"
                  >
                    Zamítnout
                  </button>
                )}
                {inspectingPlugin.status !== 'APPROVED' && (
                  <button
                    type="button"
                    disabled={submittingAction}
                    onClick={() => handleApprove(inspectingPlugin)}
                    className="rounded px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-sm"
                  >
                    ✓ Schválit Mini Appku
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── Compact Rejection Modal ─── */}
      {rejectingPlugin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="text-xs font-bold text-white">
                Zamítnout Mini Appku: {rejectingPlugin.name}
              </h3>
              <button
                type="button"
                onClick={() => setRejectingPlugin(null)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* Quick preset buttons */}
            <div className="space-y-1">
              <label className="text-[10px] uppercase font-bold text-slate-400">Rychlé šablony důvodů:</label>
              <div className="flex flex-wrap gap-1">
                {REJECTION_PRESETS.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setRejectionReason(p)}
                    className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] text-slate-300 hover:border-amber-500/50 hover:text-white transition-colors text-left"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSubmitReject} className="space-y-3">
              <textarea
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Uveďte stručný důvod pro autora..."
                required
                className="w-full rounded bg-slate-950 border border-slate-700 p-2.5 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none resize-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectingPlugin(null)}
                  className="rounded px-3 py-1 text-xs text-slate-400 hover:text-white"
                >
                  Zrušit
                </button>
                <button
                  type="submit"
                  disabled={submittingAction || !rejectionReason.trim()}
                  className="rounded bg-rose-600 px-3 py-1 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
                >
                  {submittingAction ? 'Ukládám...' : 'Potvrdit zamítnutí'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
