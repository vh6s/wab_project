import { useState, useEffect } from 'react'
import { useParams, Link, createFileRoute } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Plugin, SinglePluginResponse } from '../types/plugin'
import { PluginRenderer } from '../components/plugins/PluginRenderer'
import { DiceIcon, SwordsIcon } from '../components/icons'

export const Route = createFileRoute('/plugins/$pluginId')({
  component: PluginDetailPage,
})

function PluginDetailPage() {
  const { pluginId } = useParams({ from: '/plugins/$pluginId' })

  const [plugin, setPlugin] = useState<Plugin | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [sandboxResetKey, setSandboxResetKey] = useState<number>(0)

  useEffect(() => {
    async function loadPlugin() {
      try {
        setLoading(true)
        setError(null)
        const res = await api.get<SinglePluginResponse>(`/plugins/${pluginId}`)
        setPlugin(res.plugin)
      } catch (err) {
        if (err instanceof ApiError) {
          setError(err.message)
        } else {
          setError('Nepodařilo se načíst detail herního pluginu. Zkontrolujte prosím připojení k síti.')
        }
      } finally {
        setLoading(false)
      }
    }
    loadPlugin()
  }, [pluginId])

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
        <div className="h-8 w-48 bg-slate-800 rounded-xl animate-pulse" />
        <div className="h-64 bg-slate-900 rounded-2xl animate-pulse border border-slate-800" />
      </div>
    )
  }

  if (error || !plugin) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">Herní plugin nebyl nalezen</h1>
        <p className="text-sm text-slate-300 max-w-md mx-auto">
          {error || 'Požadovaný herní plugin neexistuje nebo k němu nemáte přístup.'}
        </p>
        <Link
          to="/plugins"
          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
        >
          ← Zpět do katalogu herních pluginů
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Top Link */}
      <div>
        <Link
          to="/plugins"
          className="text-sm font-semibold text-slate-300 hover:text-amber-400 transition-colors"
        >
          ← Zpět do katalogu herních pluginů
        </Link>
      </div>

      {/* Header Card */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {plugin.game && (
                <Link
                  to="/games/$gameId"
                  params={{ gameId: plugin.game.id }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1 font-semibold text-amber-400 hover:bg-slate-700 transition-colors"
                >
                  <DiceIcon className="h-3.5 w-3.5" />
                  <span>{plugin.game.title}</span>
                </Link>
              )}
              <span className="rounded-lg bg-emerald-500/15 px-3 py-1 font-semibold text-emerald-300">
                Schválený herní plugin
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-white">
              {plugin.name}
            </h1>

            <p className="text-base text-slate-200 max-w-3xl leading-relaxed">
              {plugin.description || 'Pro tento herní plugin nebyl zadán bližší popis.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
            <Link
              to="/sessions/new"
              className="flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              <SwordsIcon className="h-4 w-4" />
              <span>Založit stůl s tímto pluginem</span>
            </Link>

            <button
              type="button"
              onClick={() => setSandboxResetKey((k) => k + 1)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 transition-colors"
            >
              Restartovat zkušební hru
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 border-t border-slate-800 pt-4 text-sm text-slate-300">
          <span>
            Autor: <strong className="text-white">{plugin.author?.username || 'Hráč'}</strong>
          </span>
          <span>
            Přidáno:{' '}
            <strong className="text-white">
              {new Date(plugin.createdAt).toLocaleDateString('cs-CZ')}
            </strong>
          </span>
        </div>
      </section>

      {/* Interactive Testing Area */}
      <section aria-labelledby="plugin-preview-heading" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 id="plugin-preview-heading" className="text-lg font-bold text-white">
            Vyzkoušejte si herní plugin nanečisto
          </h2>
          <span className="text-sm text-slate-300">
            Zde si můžete vyzkoušet ovládání herního pluginu tak, jak funguje u herního stolu.
          </span>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
          <PluginRenderer
            key={sandboxResetKey}
            schema={plugin.uiSchema}
            currentUserId="player_1"
            participants={[
              { id: 'player_1', username: 'Vy (Hráč 1)' },
              { id: 'player_2', username: 'Spoluhráč 2' },
              { id: 'player_3', username: 'Spoluhráč 3' },
            ]}
          />
        </div>
      </section>
    </div>
  )
}
