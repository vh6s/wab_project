import { useState, useEffect, useMemo } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Plugin, PluginStatus } from '../types/plugin'
import type { Game } from '../types/api'
import { AdminPluginFilterBar } from '../components/admin/AdminPluginFilterBar'
import { AdminPluginTable } from '../components/admin/AdminPluginTable'
import { AdminPluginInspectModal } from '../components/admin/AdminPluginInspectModal'
import { AdminPluginRejectModal } from '../components/admin/AdminPluginRejectModal'

export const Route = createFileRoute('/admin/')({
  component: AdminPluginsApprovalPage,
})

function AdminPluginsApprovalPage() {
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [games, setGames] = useState<Game[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)

  // Status & Search filters
  const [statusFilter, setStatusFilter] = useState<'ALL' | PluginStatus>('PENDING')
  const [search, setSearch] = useState('')
  const [selectedGameId, setSelectedGameId] = useState<string>('')

  // Modals state
  const [inspectingPlugin, setInspectingPlugin] = useState<Plugin | null>(null)
  const [rejectingPlugin, setRejectingPlugin] = useState<Plugin | null>(null)
  const [submittingAction, setSubmittingAction] = useState(false)

  const loadData = async () => {
    try {
      setLoading(true)
      setError(null)
      const [pluginsRes, gamesRes] = await Promise.all([
        api.get<{ total: number; plugins: Plugin[] }>('/admin/plugins'),
        api.get<{ total?: number; games?: Game[] } | Game[]>('/games'),
      ])
      setPlugins(pluginsRes.plugins || [])
      const gameItems = Array.isArray(gamesRes) ? gamesRes : gamesRes?.games ?? []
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
  const handleSubmitReject = async (pluginId: string, rejectionReason: string) => {
    try {
      setSubmittingAction(true)
      await api.patch(`/admin/plugins/${pluginId}/review`, {
        status: 'REJECTED',
        rejectionReason,
      })
      const targetPlugin = plugins.find((p) => p.id === pluginId)
      setActionSuccess(`Plugin „${targetPlugin?.name || ''}“ byl zamítnut.`)
      setPlugins((prev) =>
        prev.map((p) => (p.id === pluginId ? { ...p, status: 'REJECTED', rejectionReason } : p))
      )
      if (inspectingPlugin?.id === pluginId) {
        setInspectingPlugin((prev) => (prev ? { ...prev, status: 'REJECTED', rejectionReason } : null))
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

  return (
    <div className="space-y-3">
      {/* Alert Messages */}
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

      {/* Filter strip */}
      <AdminPluginFilterBar
        statusFilter={statusFilter}
        onSelectStatus={setStatusFilter}
        countPending={countPending}
        countApproved={countApproved}
        countRejected={countRejected}
        countTotal={countTotal}
        search={search}
        onSearchChange={setSearch}
        selectedGameId={selectedGameId}
        onGameSelect={setSelectedGameId}
        games={games}
        hasFilters={hasFilters}
        onResetFilters={() => {
          setStatusFilter('ALL')
          setSearch('')
          setSelectedGameId('')
        }}
      />

      {/* Table of Plugins */}
      <AdminPluginTable
        loading={loading}
        plugins={filteredPlugins}
        statusFilter={statusFilter}
        countTotal={countTotal}
        onResetStatus={() => setStatusFilter('ALL')}
        onInspect={(p) => setInspectingPlugin(p)}
        onApprove={handleApprove}
        onReject={(p) => setRejectingPlugin(p)}
        submittingAction={submittingAction}
      />

      {/* Review & Audit Modal */}
      {inspectingPlugin && (
        <AdminPluginInspectModal
          plugin={inspectingPlugin}
          submittingAction={submittingAction}
          onClose={() => setInspectingPlugin(null)}
          onApprove={handleApprove}
          onOpenReject={(p) => setRejectingPlugin(p)}
        />
      )}

      {/* Rejection Modal */}
      {rejectingPlugin && (
        <AdminPluginRejectModal
          plugin={rejectingPlugin}
          submitting={submittingAction}
          onClose={() => setRejectingPlugin(null)}
          onSubmit={handleSubmitReject}
        />
      )}
    </div>
  )
}
