import { useState, useEffect, useMemo } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Plugin, PluginStatus } from '../types/plugin'
import type { Game } from '../types/api'
import { PluginRenderer } from '../components/plugins/PluginRenderer'
import { SearchIcon } from '../components/icons'

export const Route = createFileRoute('/admin/')({
  component: AdminPluginsApprovalPage,
})

function AdminPluginsApprovalPage() {
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [games, setGames] = useState<Game[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)

  // Default to PENDING as requested
  const [statusFilter, setStatusFilter] = useState<'ALL' | PluginStatus>('PENDING')
  const [search, setSearch] = useState('')
  const [selectedGameId, setSelectedGameId] = useState<string>('')

  // Modals
  const [inspectingPlugin, setInspectingPlugin] = useState<Plugin | null>(null)
  const [inspectTab, setInspectTab] = useState<'preview' | 'code'>('preview')
  const [copiedCode, setCopiedCode] = useState(false)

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

  const handleApprove = async (plugin: Plugin) => {
    try {
      setSubmittingAction(true)
      setActionSuccess(null)
      await api.patch(`/admin/plugins/${plugin.id}/review`, { status: 'APPROVED' })
      setActionSuccess(`Plugin „${plugin.name}“ byl schválen.`)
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

  // Filtered plugins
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

  // Plugin JSON file generation
  const pluginFileContent = useMemo(() => {
    if (!inspectingPlugin) return ''
    const fileData = {
      name: inspectingPlugin.name,
      version: inspectingPlugin.version,
      gameTitle: inspectingPlugin.game?.title || '',
      description: inspectingPlugin.description || '',
      uiSchema: inspectingPlugin.uiSchema,
      defaultState: inspectingPlugin.defaultState || {},
    }
    return JSON.stringify(fileData, null, 2)
  }, [inspectingPlugin])

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(pluginFileContent)
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 2000)
    } catch {
      // fallback
    }
  }

  const handleDownloadFile = () => {
    if (!inspectingPlugin) return
    const blob = new Blob([pluginFileContent], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${inspectingPlugin.name.toLowerCase().replace(/[^a-z0-9]/gi, '_')}.plugin.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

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

      {/* ─── High-Density Plain Table ─── */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/90 overflow-hidden shadow-sm">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">
            Načítání pluginů...
          </div>
        ) : filteredPlugins.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400 space-y-2">
            <p>
              {statusFilter === 'PENDING'
                ? 'V tuto chvíli žádné pluginy nečekají na posouzení.'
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
                  <th className="py-2.5 px-3">Plugin</th>
                  <th className="py-2.5 px-3 w-24 hidden md:table-cell text-center">Prvky</th>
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
                  const widgetCount = plugin.uiSchema?.widgets?.length || 0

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

                      {/* Plugin Name & Description */}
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

                      {/* Widgets count */}
                      <td className="py-2 px-3 text-center text-slate-400 text-[11px] hidden md:table-cell whitespace-nowrap">
                        {widgetCount} {widgetCount === 1 ? 'prvek' : widgetCount < 5 ? 'prvky' : 'prvků'}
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
                          {/* Code file button */}
                          <button
                            type="button"
                            onClick={() => {
                              setInspectingPlugin(plugin)
                              setInspectTab('code')
                            }}
                            className="rounded px-2 py-1 text-[11px] font-mono font-medium text-amber-400/90 bg-amber-500/10 hover:bg-amber-500/20 hover:text-amber-300 border border-amber-500/20 transition-colors"
                            title="Zobrazit soubor pluginu (JSON kód)"
                          >
                            Soubor (.json)
                          </button>

                          {/* Test preview */}
                          <button
                            type="button"
                            onClick={() => {
                              setInspectingPlugin(plugin)
                              setInspectTab('preview')
                            }}
                            className="rounded px-2 py-1 text-[11px] font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 hover:text-white transition-colors"
                          >
                            Náhled
                          </button>

                          {/* Approve */}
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

                          {/* Reject */}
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

      {/* ─── Inspect Modal: Sandbox & Plugin File (JSON) ─── */}
      {inspectingPlugin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm">
          <div className="relative flex flex-col h-[90vh] max-h-[850px] w-full max-w-4xl rounded-xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden">
            {/* Header with Tab Switcher */}
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 bg-slate-950 shrink-0">
              <div className="flex items-center gap-3">
                <span className="font-bold text-white text-sm">{inspectingPlugin.name}</span>
                <span className="text-[10px] text-slate-500 font-mono">v{inspectingPlugin.version}</span>
                <span className="text-xs text-slate-400">({inspectingPlugin.game?.title || 'Hra'})</span>
              </div>

              {/* Tab Switcher & Close */}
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
                    🎮 Živý náhled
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
                    <span>Soubor pluginu (JSON)</span>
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
            <div className="flex-1 overflow-y-auto p-4">
              {inspectTab === 'preview' ? (
                <div className="space-y-3">
                  {inspectingPlugin.description && (
                    <p className="text-xs text-slate-300 bg-slate-950 p-2.5 rounded border border-slate-800">
                      {inspectingPlugin.description}
                    </p>
                  )}

                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <PluginRenderer
                      schema={inspectingPlugin.uiSchema}
                      state={inspectingPlugin.defaultState || {}}
                      readOnly={false}
                      participants={[
                        { id: 'admin_test_1', username: 'Test Hráč 1', role: 'HOST' },
                        { id: 'admin_test_2', username: 'Test Hráč 2', role: 'PLAYER' },
                      ]}
                    />
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col space-y-2">
                  {/* Code Toolbar */}
                  <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs">
                    <span className="text-slate-400 font-mono text-[11px]">
                      {inspectingPlugin.name.toLowerCase().replace(/[^a-z0-9]/gi, '_')}.plugin.json
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        className="rounded bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] text-slate-200 font-medium transition-colors"
                      >
                        {copiedCode ? '✓ Zkopírováno' : 'Kopírovat JSON'}
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadFile}
                        className="rounded bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] text-slate-200 font-medium transition-colors"
                      >
                        Stáhnout soubor
                      </button>
                    </div>
                  </div>

                  {/* Raw Code View */}
                  <div className="flex-1 min-h-[350px] overflow-auto rounded border border-slate-800 bg-slate-950 p-3">
                    <pre className="font-mono text-xs text-slate-200 leading-relaxed whitespace-pre selection:bg-amber-500/30">
                      {pluginFileContent}
                    </pre>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-slate-800 px-4 py-2.5 bg-slate-950 shrink-0">
              <button
                type="button"
                onClick={() => setInspectingPlugin(null)}
                className="rounded px-3 py-1.5 text-xs text-slate-400 hover:text-white"
              >
                Zavřít
              </button>
              <div className="flex items-center gap-2">
                {inspectingPlugin.status !== 'REJECTED' && (
                  <button
                    type="button"
                    disabled={submittingAction}
                    onClick={() => handleOpenReject(inspectingPlugin)}
                    className="rounded px-3 py-1.5 text-xs text-rose-400 hover:bg-rose-500/10"
                  >
                    Zamítnout
                  </button>
                )}
                {inspectingPlugin.status !== 'APPROVED' && (
                  <button
                    type="button"
                    disabled={submittingAction}
                    onClick={() => handleApprove(inspectingPlugin)}
                    className="rounded px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500"
                  >
                    Schválit plugin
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
                Zamítnout plugin: {rejectingPlugin.name}
              </h3>
              <button
                type="button"
                onClick={() => setRejectingPlugin(null)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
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
