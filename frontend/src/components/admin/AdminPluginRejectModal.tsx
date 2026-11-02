import { useState } from 'react'
import type { Plugin } from '../../types/plugin'
import { REJECTION_PRESETS } from '../../lib/miniapp-security'

export interface AdminPluginRejectModalProps {
  plugin: Plugin
  submitting: boolean
  onClose: () => void
  onSubmit: (pluginId: string, reason: string) => Promise<void>
}

export function AdminPluginRejectModal({
  plugin,
  submitting,
  onClose,
  onSubmit,
}: AdminPluginRejectModalProps) {
  const [rejectionReason, setRejectionReason] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rejectionReason.trim()) return
    await onSubmit(plugin.id, rejectionReason.trim())
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <h3 className="text-xs font-bold text-white">
            Zamítnout herní plugin: {plugin.name}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white"
          >
            ✕
          </button>
        </div>

        {/* Quick preset buttons */}
        <div className="space-y-1">
          <label className="text-[10px] uppercase font-bold text-slate-400">Rychlé šablony důvodů:</label>
          <div className="flex flex-wrap gap-1">
            {REJECTION_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setRejectionReason(preset)}
                className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] text-slate-300 hover:border-amber-500/50 hover:text-white transition-colors text-left"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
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
              onClick={onClose}
              className="rounded px-3 py-1 text-xs text-slate-400 hover:text-white"
            >
              Zrušit
            </button>
            <button
              type="submit"
              disabled={submitting || !rejectionReason.trim()}
              className="rounded bg-rose-600 px-3 py-1 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              {submitting ? 'Ukládám...' : 'Potvrdit zamítnutí'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

