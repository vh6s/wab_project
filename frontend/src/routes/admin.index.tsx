import { useState, useEffect, useMemo } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Plugin, PluginStatus } from '../types/plugin'
import type { Game } from '../types/api'
import { PluginRenderer } from '../components/plugins/PluginRenderer'
import { SearchIcon, XIcon } from '../components/icons'

export const Route = createFileRoute('/admin/')({
  component: AdminPluginsApprovalPage,
})

function AdminPluginsApprovalPage() {
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [games, setGames] = useState<Game[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)

  // Filters
  const [statusFilter, setStatusFilter] = useState<'ALL' | PluginStatus>('ALL')
  const [search, setSearch] = useState('')
  const [selectedGameId, setSelectedGameId] = useState<string>('')

  // Review & Testing Modal
  const [inspectingPlugin, setInspectingPlugin] = useState<Plugin | null>(null)

  // Rejection Dialog Modal
  const [rejectingPlugin, setRejectingPlugin] = useState<Plugin | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [rejectionError, setRejectionError] = useState<string | null>(null)
  const [submittingAction, setSubmittingAction] = useState(false)

  // Fetch data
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
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('Nepodařilo se načíst pluginy ke schválení. Zkontrolujte prosím připojení k síti a zkuste to znovu.')
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Action: Approve plugin
  const handleApprove = async (plugin: Plugin) => {
    try {
      setSubmittingAction(true)
      setActionSuccess(null)
      setError(null)

      await api.patch(`/admin/plugins/${plugin.id}/review`, {
        status: 'APPROVED',
      })

      setActionSuccess(`Plugin „${plugin.name}“ byl úspěšně schválen a je nyní dostupný hráčům v katalogu.`)
      
      // Update local state
      setPlugins((prev) =>
        prev.map((p) => (p.id === plugin.id ? { ...p, status: 'APPROVED', rejectionReason: null } : p))
      )

      if (inspectingPlugin?.id === plugin.id) {
        setInspectingPlugin((prev) => (prev ? { ...prev, status: 'APPROVED', rejectionReason: null } : null))
      }
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Nepodařilo se schválit plugin.')
    } finally {
      setSubmittingAction(false)
    }
  }

  // Action: Open reject modal
  const handleOpenRejectModal = (plugin: Plugin) => {
    setRejectingPlugin(plugin)
    setRejectionReason('')
    setRejectionError(null)
  }

  // Action: Submit rejection
  const handleSubmitReject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rejectingPlugin) return

    if (!rejectionReason.trim()) {
      setRejectionError('Uveďte prosím srozumitelný důvod zamítnutí pro autora pluginu.')
      return
    }

    try {
      setSubmittingAction(true)
      setRejectionError(null)

      await api.patch(`/admin/plugins/${rejectingPlugin.id}/review`, {
        status: 'REJECTED',
        rejectionReason: rejectionReason.trim(),
      })

      setActionSuccess(`Plugin „${rejectingPlugin.name}“ byl zamítnut a autor byl informován.`)

      // Update local state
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
      setRejectionError(err instanceof ApiError ? err.message : 'Nepodařilo se zamítnout plugin.')
    } finally {
      setSubmittingAction(false)
    }
  }

  // Filtered plugins
  const filteredPlugins = useMemo(() => {
    return plugins.filter((p) => {
      // Status filter
      if (statusFilter !== 'ALL' && p.status !== statusFilter) {
        return false
      }
      // Game filter
      if (selectedGameId && p.gameId !== selectedGameId) {
        return false
      }
      // Search filter
      if (search.trim()) {
        const query = search.toLowerCase()
        const matchName = p.name.toLowerCase().includes(query)
        const matchDesc = p.description?.toLowerCase().includes(query) || false
        const matchAuthor = p.author?.username.toLowerCase().includes(query) || false
        const matchEmail = (p.author as any)?.email?.toLowerCase().includes(query) || false
        const matchGame = p.game?.title.toLowerCase().includes(query) || false
        if (!matchName && !matchDesc && !matchAuthor && !matchEmail && !matchGame) {
          return false
        }
      }
      return true
    })
  }, [plugins, statusFilter, selectedGameId, search])

  // Stat counters
  const countPending = useMemo(() => plugins.filter((p) => p.status === 'PENDING').length, [plugins])
  const countApproved = useMemo(() => plugins.filter((p) => p.status === 'APPROVED').length, [plugins])
  const countRejected = useMemo(() => plugins.filter((p) => p.status === 'REJECTED').length, [plugins])
  const countTotal = plugins.length

  return (
    <div className="space-y-6">
      {/* Alert Banner / Messages */}
      {actionSuccess && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs font-semibold text-emerald-300 animate-in fade-in">
          <div className="flex items-center gap-2">
            <span className="text-base">✓</span>
            <span>{actionSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            className="text-emerald-400 hover:text-white text-sm"
          >
            ✕
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-semibold text-rose-300 animate-in fade-in">
          <div className="flex items-center gap-2">
            <span className="text-base">⚠️</span>
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-400 hover:text-white text-sm"
          >
            ✕
          </button>
        </div>
      )}

      {/* ─── Metric Stat Cards ─── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Pending Card */}
        <button
          type="button"
          onClick={() => setStatusFilter('PENDING')}
          className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition-all ${
            statusFilter === 'PENDING'
              ? 'border-amber-400 bg-amber-500/10 ring-1 ring-amber-400/50 shadow-md shadow-amber-500/10'
              : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xl shrink-0">
            ⏳
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Čeká na kontrolu
            </p>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black text-amber-400 font-mono">{countPending}</span>
              {countPending > 0 && (
                <span className="inline-flex h-2 w-2 rounded-full bg-amber-400 animate-ping" />
              )}
            </div>
          </div>
        </button>

        {/* Approved Card */}
        <button
          type="button"
          onClick={() => setStatusFilter('APPROVED')}
          className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition-all ${
            statusFilter === 'APPROVED'
              ? 'border-emerald-400 bg-emerald-500/10 ring-1 ring-emerald-400/50 shadow-md shadow-emerald-500/10'
              : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xl shrink-0">
            ✓
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Schválené
            </p>
            <span className="text-2xl font-black text-emerald-400 font-mono">{countApproved}</span>
          </div>
        </button>

        {/* Rejected Card */}
        <button
          type="button"
          onClick={() => setStatusFilter('REJECTED')}
          className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition-all ${
            statusFilter === 'REJECTED'
              ? 'border-rose-400 bg-rose-500/10 ring-1 ring-rose-400/50 shadow-md shadow-rose-500/10'
              : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xl shrink-0">
            ✕
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Zamítnuté
            </p>
            <span className="text-2xl font-black text-rose-400 font-mono">{countRejected}</span>
          </div>
        </button>

        {/* Total Card */}
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition-all ${
            statusFilter === 'ALL'
              ? 'border-indigo-400 bg-indigo-500/10 ring-1 ring-indigo-400/50 shadow-md shadow-indigo-500/10'
              : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 text-xl shrink-0">
            📦
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Všechny pluginy
            </p>
            <span className="text-2xl font-black text-white font-mono">{countTotal}</span>
          </div>
        </button>
      </div>

      {/* ─── Search and Filters Bar ─── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-3">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
              statusFilter === 'ALL'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            Všechny ({countTotal})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('PENDING')}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
              statusFilter === 'PENDING'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-amber-400 hover:bg-slate-800'
            }`}
          >
            <span>Čeká na schválení</span>
            <span className="rounded-full bg-amber-400/20 px-1.5 py-0.2 text-[10px] font-bold">
              {countPending}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('APPROVED')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
              statusFilter === 'APPROVED'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            Schválené ({countApproved})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('REJECTED')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
              statusFilter === 'REJECTED'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            Zamítnuté ({countRejected})
          </button>
        </div>

        {/* Search & Game Dropdown */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Hledat plugin nebo autora..."
              className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-1.5 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 text-xs"
              >
                ✕
              </button>
            )}
          </div>

          <select
            value={selectedGameId}
            onChange={(e) => setSelectedGameId(e.target.value)}
            className="rounded-xl border border-slate-700/80 bg-slate-950/80 py-1.5 px-3 text-xs text-slate-300 focus:border-amber-500 focus:outline-none"
          >
            <option value="">Všechny deskovky</option>
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ─── Plugin Approval Queue List ─── */}
      {loading ? (
        <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/40 p-12">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
            <p className="text-xs text-slate-400">Načítání pluginů ke kontrole...</p>
          </div>
        </div>
      ) : filteredPlugins.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/40 p-12 text-center space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800 text-slate-400 text-2xl">
            🧩
          </div>
          <h3 className="text-sm font-bold text-white">Nenalezeny žádné pluginy</h3>
          <p className="max-w-md text-xs text-slate-400">
            {statusFilter === 'PENDING'
              ? 'Všechny herní pluginy jsou zkontrolovány. V tuto chvíli žádné další nerozhodnuté žádosti nečekají.'
              : 'Podle zadaných filtrů a vyhledávání nebyl nalezen žádný plugin.'}
          </p>
          {(statusFilter !== 'ALL' || search || selectedGameId) && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL')
                setSearch('')
                setSelectedGameId('')
              }}
              className="mt-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700"
            >
              Resetovat filtry
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPlugins.map((plugin) => {
            const isPending = plugin.status === 'PENDING'
            const isApproved = plugin.status === 'APPROVED'
            const isRejected = plugin.status === 'REJECTED'
            const widgets = plugin.uiSchema?.widgets || []

            return (
              <div
                key={plugin.id}
                className={`rounded-2xl border p-5 backdrop-blur-sm transition-all space-y-4 ${
                  isPending
                    ? 'border-amber-500/40 bg-gradient-to-r from-amber-500/5 via-slate-900/80 to-slate-900/80 shadow-lg shadow-amber-500/5'
                    : isApproved
                    ? 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                    : 'border-rose-500/30 bg-rose-500/5 hover:border-rose-500/40'
                }`}
              >
                {/* Header row: Game name, Plugin Title, Status pill */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="rounded-lg bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 text-[11px] font-bold text-indigo-300">
                        🎲 {plugin.game?.title || 'Obecná deskovka'}
                      </span>
                      <h3 className="text-base font-bold text-white tracking-tight">
                        {plugin.name}
                      </h3>
                      <span className="rounded-md bg-slate-800 border border-slate-700 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
                        v{plugin.version}
                      </span>
                    </div>

                    {plugin.description && (
                      <p className="text-xs text-slate-300 line-clamp-2 max-w-3xl">
                        {plugin.description}
                      </p>
                    )}
                  </div>

                  {/* Status Badge */}
                  <div>
                    {isPending && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/40 px-3 py-1 text-xs font-bold text-amber-300">
                        <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                        Čeká na schválení
                      </span>
                    )}
                    {isApproved && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-3 py-1 text-xs font-bold text-emerald-300">
                        ✓ Schváleno
                      </span>
                    )}
                    {isRejected && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 border border-rose-500/40 px-3 py-1 text-xs font-bold text-rose-300">
                        ✕ Zamítnuto
                      </span>
                    )}
                  </div>
                </div>

                {/* Rejection reason box if rejected */}
                {isRejected && plugin.rejectionReason && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 space-y-1">
                    <span className="font-bold text-rose-300">Důvod zamítnutí pro autora:</span>
                    <p className="text-rose-100">{plugin.rejectionReason}</p>
                  </div>
                )}

                {/* Metadata & Component preview summary */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-800/80 text-xs">
                  {/* Author info */}
                  <div className="flex items-center gap-2.5 text-slate-400">
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold text-white border border-slate-700">
                      {plugin.author?.username?.charAt(0).toUpperCase() || 'A'}
                    </div>
                    <span>
                      Autor: <strong className="text-slate-200">{plugin.author?.username || 'Neznámý'}</strong>
                    </span>
                    <span className="text-slate-600">•</span>
                    <span className="text-slate-400">
                      Vytvořeno: {new Date(plugin.createdAt).toLocaleDateString('cs-CZ')}
                    </span>
                  </div>

                  {/* Widget breakdown tags */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-slate-500">Komponenty:</span>
                    {widgets.map((w) => (
                      <span
                        key={w.id}
                        className="rounded-md bg-slate-800/80 border border-slate-700/60 px-2 py-0.5 text-[10px] font-medium text-slate-300"
                        title={w.description}
                      >
                        {w.type === 'dice_roller'
                          ? '🎲 '
                          : w.type === 'counter'
                          ? '🔢 '
                          : w.type === 'track'
                          ? '🎯 '
                          : w.type === 'timer'
                          ? '⏱️ '
                          : '📋 '}
                        {w.label}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Action buttons footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setInspectingPlugin(plugin)}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition-all shadow-sm"
                  >
                    <span>🔍</span>
                    <span>Zkontrolovat a otestovat náhled</span>
                  </button>

                  <div className="flex items-center gap-2">
                    {/* If not approved, can approve */}
                    {!isApproved && (
                      <button
                        type="button"
                        disabled={submittingAction}
                        onClick={() => handleApprove(plugin)}
                        className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 px-4 py-2 text-xs font-bold text-white shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
                      >
                        <span>✓</span>
                        <span>{isRejected ? 'Znovu schválit plugin' : 'Schválit plugin'}</span>
                      </button>
                    )}

                    {/* If not rejected, can reject */}
                    {!isRejected && (
                      <button
                        type="button"
                        disabled={submittingAction}
                        onClick={() => handleOpenRejectModal(plugin)}
                        className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 px-3.5 py-2 text-xs font-semibold transition-all disabled:opacity-50"
                      >
                        <span>✕</span>
                        <span>{isApproved ? 'Odebrat schválení / Zamítnout' : 'Zamítnout'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ─── Detailed Review & Live Interactive Tester Modal ─── */}
      {inspectingPlugin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="relative flex flex-col max-h-[92vh] w-full max-w-5xl rounded-3xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-slate-950/60">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 text-lg">
                  🧩
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-white">{inspectingPlugin.name}</h2>
                    <span className="rounded-md bg-slate-800 border border-slate-700 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
                      v{inspectingPlugin.version}
                    </span>
                    {inspectingPlugin.status === 'PENDING' && (
                      <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                        Čeká na kontrolu
                      </span>
                    )}
                    {inspectingPlugin.status === 'APPROVED' && (
                      <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        Schváleno
                      </span>
                    )}
                    {inspectingPlugin.status === 'REJECTED' && (
                      <span className="rounded-full bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                        Zamítnuto
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Pro deskovou hru: <strong className="text-white">{inspectingPlugin.game?.title || 'Obecná'}</strong> • Autor: <strong className="text-slate-300">{inspectingPlugin.author?.username}</strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInspectingPlugin(null)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Description */}
              {inspectingPlugin.description && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Popis pluginu od autora
                  </h4>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {inspectingPlugin.description}
                  </p>
                </div>
              )}

              {/* Live Interactive Sandbox Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <span>🎮</span>
                      <span>Živý interaktivní náhled pro administrátora</span>
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Vyzkoušejte házení kostkami, počítadla a tlačítka přímo v tomto pískovišti před schválením.
                    </p>
                  </div>
                  <span className="rounded-full bg-indigo-500/10 border border-indigo-500/30 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-300">
                    Testovací režim
                  </span>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                  <PluginRenderer
                    schema={inspectingPlugin.uiSchema}
                    state={inspectingPlugin.defaultState || {}}
                    readOnly={false}
                    participants={[
                      { id: 'admin_test_1', username: 'Testovací hráč 1', role: 'HOST' },
                      { id: 'admin_test_2', username: 'Testovací hráč 2', role: 'PLAYER' },
                    ]}
                  />
                </div>
              </div>

              {/* Schema Widgets Breakdown */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Seznam nakonfigurovaných komponent ({inspectingPlugin.uiSchema?.widgets?.length || 0})
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(inspectingPlugin.uiSchema?.widgets || []).map((w) => (
                    <div
                      key={w.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/40 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">{w.label}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-amber-400">
                          {w.type}
                        </span>
                      </div>
                      {w.description && (
                        <p className="text-[11px] text-slate-400 leading-tight">{w.description}</p>
                      )}
                      <div className="text-[10px] text-slate-500 font-mono pt-1">
                        Rozsah: {w.scope === 'per_player' ? 'pro každého hráče' : 'sdílené pro stůl'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="flex items-center justify-between border-t border-slate-800 px-6 py-4 bg-slate-950/80">
              <button
                type="button"
                onClick={() => setInspectingPlugin(null)}
                className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition-colors"
              >
                Zavřít náhled
              </button>

              <div className="flex items-center gap-2">
                {inspectingPlugin.status !== 'REJECTED' && (
                  <button
                    type="button"
                    disabled={submittingAction}
                    onClick={() => {
                      const p = inspectingPlugin
                      handleOpenRejectModal(p)
                    }}
                    className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 px-4 py-2 text-xs font-semibold transition-all disabled:opacity-50"
                  >
                    <span>✕</span>
                    <span>Zamítnout plugin</span>
                  </button>
                )}

                {inspectingPlugin.status !== 'APPROVED' && (
                  <button
                    type="button"
                    disabled={submittingAction}
                    onClick={() => handleApprove(inspectingPlugin)}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 px-5 py-2 text-xs font-bold text-white shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
                  >
                    <span>✓</span>
                    <span>Schválit tento plugin</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── Rejection Reason Modal ─── */}
      {rejectingPlugin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-lg rounded-3xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
                  ✕
                </div>
                <h3 className="text-base font-bold text-white">
                  Zamítnutí pluginu „{rejectingPlugin.name}“
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectingPlugin(null)}
                className="text-slate-500 hover:text-white"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300">
              Uveďte prosím autorovi důvod zamítnutí, aby věděl, co má upravit nebo doplnit před opětovným odesláním ke kontrole.
            </p>

            {rejectionError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                {rejectionError}
              </div>
            )}

            <form onSubmit={handleSubmitReject} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">
                  Důvod zamítnutí (zobrazí se autorovi):
                </label>
                <textarea
                  rows={4}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Např.: Rozvržení komponent není dostatečně přehledné na mobilních zařízeních, nebo chybí vysvětlení pravidel bodování."
                  maxLength={500}
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950 p-3 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500 resize-none"
                />
                <div className="flex justify-end text-[10px] text-slate-500">
                  {rejectionReason.length} / 500 znaků
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setRejectingPlugin(null)}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition-colors"
                >
                  Zrušit
                </button>
                <button
                  type="submit"
                  disabled={submittingAction || !rejectionReason.trim()}
                  className="rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-95 px-4 py-2 text-xs font-bold text-white shadow-md shadow-rose-600/20 transition-all disabled:opacity-50"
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

