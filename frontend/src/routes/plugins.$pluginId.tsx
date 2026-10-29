import { useState, useEffect } from 'react'
import { useParams, Link, createFileRoute } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Plugin, SinglePluginResponse } from '../types/plugin'
import { PluginRenderer } from '../components/plugins/PluginRenderer'
import { DiceIcon, SwordsIcon, UserIcon } from '../components/icons'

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
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
        <div className="h-8 w-48 bg-slate-800 rounded-xl animate-pulse" />
        <div className="h-64 bg-slate-800/40 rounded-3xl animate-pulse border border-slate-800" />
      </div>
    )
  }

  if (error || !plugin) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/10 text-2xl text-rose-400">
          ⚠️
        </div>
        <h2 className="text-xl font-bold text-white">Chyba při načítání pluginu</h2>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          {error || 'Požadovaný herní plugin nebyl nalezen nebo k němu nemáte oprávnění.'}
        </p>
        <div className="pt-2">
          <Link
            to="/plugins"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition-colors"
          >
            ← Zpět do katalogu pluginů
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Breadcrumb & Navigation */}
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <Link to="/plugins" className="hover:text-amber-400 transition-colors">
          Katalog pluginů
        </Link>
        <span>/</span>
        <span className="text-white font-semibold">{plugin.name}</span>
      </div>

      {/* Header Info Hero */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8 backdrop-blur-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {plugin.game && (
                <Link
                  to="/games/$gameId"
                  params={{ gameId: plugin.game.id }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-400 border border-indigo-500/20 hover:bg-indigo-500/20 transition-colors"
                >
                  <DiceIcon className="h-3.5 w-3.5" />
                  <span>{plugin.game.title}</span>
                </Link>
              )}
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-mono text-slate-300 border border-slate-700">
                Verze {plugin.version}
              </span>
              <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 border border-emerald-500/20">
                Schváleno komunitou
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-white">
              {plugin.name}
            </h1>

            <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
              {plugin.description || 'Pro tento herní plugin zatím nebyl zadán bližší popis.'}
            </p>
          </div>

          {/* Action CTA */}
          <div className="flex flex-col gap-2.5 shrink-0">
            <Link
              to="/sessions/new"
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-3 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:from-amber-400 hover:to-amber-500 transition-all active:scale-95"
            >
              <SwordsIcon className="h-4 w-4" />
              <span>Založit stůl s tímto pluginem</span>
            </Link>
            <button
              type="button"
              onClick={() => setSandboxResetKey((k) => k + 1)}
              className="flex items-center justify-center gap-2 rounded-xl bg-slate-800 border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
            >
              <span>↺</span>
              <span>Resetovat stav testování</span>
            </button>
          </div>
        </div>

        {/* Author / Details Metadata bar */}
        <div className="flex flex-wrap items-center gap-6 border-t border-slate-800 pt-6 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Autor:</span>
            <div className="flex items-center gap-1.5 font-semibold text-slate-200">
              {plugin.author?.avatarUrl ? (
                <img src={plugin.author.avatarUrl} alt="" className="h-4 w-4 rounded-full" />
              ) : (
                <UserIcon className="h-3.5 w-3.5" />
              )}
              <span>{plugin.author?.username || 'Komunita'}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500">Vytvořeno:</span>
            <span className="font-medium text-slate-300">
              {new Date(plugin.createdAt).toLocaleDateString('cs-CZ')}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500">Prvků v rozhraní:</span>
            <span className="font-semibold text-amber-400">
              {plugin.uiSchema?.widgets?.length ?? 0}
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Sandbox Testbed */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <h2 className="text-base font-bold text-white uppercase tracking-wider">
              Interaktivní zkušební herní plocha
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            Zde si můžete vyzkoušet ovládání widgetů tak, jak fungují u herního stolu.
          </span>
        </div>

        <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 backdrop-blur-sm shadow-xl">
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
      </div>
    </div>
  )
}

