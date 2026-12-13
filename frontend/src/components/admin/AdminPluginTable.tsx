import { useState } from 'react'
import type { Plugin, PluginStatus } from '../../types/plugin'

export interface AdminPluginTableProps {
  loading: boolean
  plugins: Plugin[]
  statusFilter: 'ALL' | PluginStatus
  countTotal: number
  onResetStatus: () => void
  onInspect: (plugin: Plugin) => void
  onApprove: (plugin: Plugin) => void
  onReject: (plugin: Plugin) => void
  submittingAction: boolean
}

export function AdminPluginTable({
  loading,
  plugins,
  statusFilter,
  countTotal,
  onResetStatus,
  onInspect,
  onApprove,
  onReject,
  submittingAction,
}: AdminPluginTableProps) {
  const [activeReasonTooltip, setActiveReasonTooltip] = useState<string | null>(null)

  const renderStatusBadge = (plugin: Plugin) => {
    if (plugin.status === 'PENDING') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
          K posouzení
        </span>
      )
    }
    if (plugin.status === 'APPROVED') {
      return (
        <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          ✓ Schváleno
        </span>
      )
    }
    return (
      <div className="relative inline-block">
        <button
          type="button"
          onClick={() =>
            setActiveReasonTooltip(activeReasonTooltip === plugin.id ? null : plugin.id)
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
    )
  }

  const renderActions = (plugin: Plugin, compact: boolean) => {
    const isApproved = plugin.status === 'APPROVED'
    const isRejected = plugin.status === 'REJECTED'
    const pad = compact ? 'px-3 py-2 text-xs' : 'px-2.5 py-1 text-[11px]'

    return (
      <div className="inline-flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onInspect(plugin)}
          className={`rounded font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 hover:text-white transition-colors ${pad}`}
        >
          Náhled & Audit
        </button>
        {!isApproved && (
          <button
            type="button"
            disabled={submittingAction}
            onClick={() => onApprove(plugin)}
            className={`rounded font-bold text-white bg-emerald-600 hover:bg-emerald-500 transition-colors disabled:opacity-50 ${pad}`}
          >
            Schválit
          </button>
        )}
        {!isRejected && (
          <button
            type="button"
            disabled={submittingAction}
            onClick={() => onReject(plugin)}
            className={`rounded font-medium text-rose-400 hover:text-white hover:bg-rose-500/20 transition-colors disabled:opacity-50 ${pad}`}
          >
            {isApproved ? 'Odebrat' : 'Zamítnout'}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/90 overflow-hidden shadow-sm">
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Načítání pluginů...</div>
      ) : plugins.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400 space-y-2 px-4">
          <p>
            {statusFilter === 'PENDING'
              ? 'V tuto chvíli žádné pluginy nečekají na schválení.'
              : 'Nenalezen žádný plugin odpovídající filtrům.'}
          </p>
          {statusFilter === 'PENDING' && countTotal > 0 && (
            <button
              type="button"
              onClick={onResetStatus}
              className="rounded bg-slate-800 px-3 py-1.5 text-xs text-amber-400 hover:bg-slate-700"
            >
              Zobrazit všechny pluginy ({countTotal})
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="md:hidden divide-y divide-slate-800">
            {plugins.map((plugin) => (
              <article
                key={plugin.id}
                className={`p-4 space-y-3 ${plugin.status === 'PENDING' ? 'bg-amber-500/[0.03]' : ''}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {renderStatusBadge(plugin)}
                  <span className="text-[11px] text-slate-400">
                    {new Date(plugin.createdAt).toLocaleDateString('cs-CZ')}
                  </span>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => onInspect(plugin)}
                    className="text-sm font-bold text-white hover:text-amber-400 text-left"
                  >
                    {plugin.name}
                  </button>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {plugin.game?.title || 'Obecná'} · @{plugin.author?.username || 'autor'} · v{plugin.version}
                  </p>
                  {plugin.description && (
                    <p className="text-xs text-slate-300 mt-1.5 line-clamp-2">{plugin.description}</p>
                  )}
                </div>
                <div>{renderActions(plugin, true)}</div>
              </article>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/70 text-slate-400 font-semibold select-none">
                  <th className="py-2.5 px-3 w-32">Stav</th>
                  <th className="py-2.5 px-3 w-28">Hra</th>
                  <th className="py-2.5 px-3">Herní plugin</th>
                  <th className="py-2.5 px-3 w-32">Autor</th>
                  <th className="py-2.5 px-3 w-24 hidden lg:table-cell">Datum</th>
                  <th className="py-2.5 px-3 w-56 text-right">Akce</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {plugins.map((plugin) => (
                  <tr
                    key={plugin.id}
                    className={`transition-colors hover:bg-slate-800/40 ${plugin.status === 'PENDING' ? 'bg-amber-500/[0.03]' : ''}`}
                  >
                    <td className="py-2 px-3 whitespace-nowrap">{renderStatusBadge(plugin)}</td>
                    <td className="py-2 px-3 font-medium text-slate-300 whitespace-nowrap">
                      {plugin.game?.title || 'Obecná'}
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-baseline gap-2">
                        <button
                          type="button"
                          onClick={() => onInspect(plugin)}
                          className="font-bold text-white hover:text-amber-400 transition-colors text-left"
                        >
                          {plugin.name}
                        </button>
                        <span className="text-[10px] text-slate-500 font-mono">v{plugin.version}</span>
                      </div>
                      {plugin.description && (
                        <p className="text-[11px] text-slate-400 truncate max-w-md mt-0.5">{plugin.description}</p>
                      )}
                    </td>
                    <td className="py-2 px-3 text-slate-300 font-mono text-[11px] whitespace-nowrap">
                      @{plugin.author?.username || 'autor'}
                    </td>
                    <td className="py-2 px-3 text-slate-400 text-[11px] hidden lg:table-cell whitespace-nowrap">
                      {new Date(plugin.createdAt).toLocaleDateString('cs-CZ')}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">{renderActions(plugin, false)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
