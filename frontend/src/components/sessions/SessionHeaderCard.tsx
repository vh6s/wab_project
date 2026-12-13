import { useState, useRef, useEffect } from 'react'
import { Link } from '@tanstack/react-router'
import { GroupBadge } from '../groups/GroupBadge'
import { VideoIcon } from '../icons'
import type { GameSession } from '../../types/api'

interface SessionHeaderCardProps {
  session: GameSession
  currentUserId?: string
  isAuthenticated: boolean
  isHost: boolean
  isParticipant?: boolean
  freeSlots: number
  actionLoading: boolean
  showCallPanel: boolean
  setShowCallPanel: (val: boolean) => void
  showChatPanel: boolean
  setShowChatPanel: (val: boolean) => void
  showSidebar: boolean
  setShowSidebar: (val: boolean) => void
  videoPlacement: 'sidebar' | 'center'
  setVideoPlacement: (val: 'sidebar' | 'center') => void
  onStatusChange: (status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED') => void
  onTogglePause: () => void
  onOpenFinishModal: () => void
  onJoinOrLeave: (action: 'join' | 'leave') => void
}

export function SessionHeaderCard({
  session,
  currentUserId,
  isAuthenticated,
  isHost,
  isParticipant,
  freeSlots,
  actionLoading,
  showCallPanel,
  setShowCallPanel,
  showChatPanel,
  setShowChatPanel,
  showSidebar,
  setShowSidebar,
  videoPlacement,
  setVideoPlacement,
  onStatusChange,
  onTogglePause,
  onOpenFinishModal,
  onJoinOrLeave,
}: SessionHeaderCardProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const statusLabel =
    session.status === 'OPEN'
      ? 'Otevřený'
      : session.status === 'FULL'
      ? 'Plně obsazeno'
      : session.status === 'IN_PROGRESS'
      ? session.gameState?.isPaused
        ? 'Pozastaveno'
        : 'Probíhá'
      : session.status === 'CANCELLED'
      ? 'Zrušeno'
      : 'Dokončeno'

  const statusColor =
    session.status === 'OPEN'
      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
      : session.status === 'FULL'
      ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
      : session.status === 'IN_PROGRESS'
      ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
      : session.status === 'CANCELLED'
      ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
      : 'bg-slate-800 text-slate-300 border-slate-700'

  const rawState = (session.gameState?.pluginState ?? session.gameState ?? {}) as Record<string, unknown>
  const nestedPluginState = (rawState.kcd_farkle ?? rawState) as Record<string, unknown>
  const roundNumber = Number(
    session.gameState?.turn?.roundNumber ??
      nestedPluginState.round ??
      session.gameState?.roundNumber ??
      1
  )
  const activePlayerId = String(
    session.gameState?.turn?.currentUserId ??
      nestedPluginState.activePlayerId ??
      session.gameState?.currentTurnUserId ??
      session.hostId ??
      ''
  )
  const activeParticipant = session.participants?.find((p) => p.userId === activePlayerId)
  const activePlayerLabel =
    activePlayerId === currentUserId
      ? 'Vy'
      : activeParticipant?.user?.username || session.host?.username || 'Hráč'
  const rawTarget = rawState.targetScore ?? nestedPluginState.targetScore
  const targetScore = typeof rawTarget === 'number' && rawTarget > 0 ? rawTarget : null

  return (
    <header className="rounded-2xl border border-slate-800/80 bg-[#0d111a] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      {/* Left: Back button + Title + Status + Subtitle */}
      <div className="flex items-center gap-3 min-w-0">
        <Link
          to="/sessions"
          aria-label="Zpět na herní stoly"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/80 text-slate-400 hover:border-slate-700 hover:text-white transition-colors"
        >
          ‹
        </Link>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base font-bold text-white truncate">{session.title}</h1>
            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusColor}`}>
              {statusLabel}
            </span>
            {session.group && (
              <GroupBadge
                group={session.group}
                isMembersOnly={session.isPublic === false}
              />
            )}
          </div>
          <p className="text-xs text-slate-400 truncate">
            {session.game?.title || 'Desková hra'}
            {session.plugin?.name ? ` · ${session.plugin.name}` : ''}
          </p>
        </div>
      </div>

      {/* Center: Round / Active Turn / Target Pill */}
      <div className="flex w-full md:w-auto flex-wrap items-center justify-between md:justify-start md:divide-x divide-slate-800 gap-2 md:gap-0 rounded-xl border border-slate-800/90 bg-[#121723] px-3.5 py-1.5 text-xs">
        <div className="md:pr-3 flex items-center gap-1.5 text-slate-400">
          <span>Kolo</span>
          <strong className="font-bold text-amber-400">{roundNumber}</strong>
        </div>
        <div className="md:px-3 flex items-center gap-1.5 text-slate-400">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          <span>Na tahu</span>
          <strong className="font-bold text-white">{activePlayerLabel}</strong>
        </div>
        {targetScore !== null && (
          <div className="md:pl-3 flex items-center gap-1.5 text-slate-400">
            <span>Cíl</span>
            <strong className="font-bold text-slate-200">{targetScore.toLocaleString('cs-CZ')}</strong>
          </div>
        )}
      </div>

      {/* Right: Call toggle + Primary CTA + Sidebar toggle + Menu */}
      <div className="flex flex-wrap items-center gap-2">
        {isParticipant && (
          <button
            type="button"
            onClick={() => {
              if (!showSidebar && videoPlacement === 'sidebar') setShowSidebar(true)
              setShowCallPanel(!showCallPanel)
            }}
            className={`flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              showCallPanel
                ? 'border-slate-700 bg-slate-800/90 text-white hover:bg-slate-700'
                : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            <VideoIcon className="h-3.5 w-3.5" />
            <span>Hovor</span>
          </button>
        )}

        {!isAuthenticated ? (
          <Link to="/login" className="inline-flex min-h-9 items-center rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400">
            Přihlásit se
          </Link>
        ) : isHost && (session.status === 'OPEN' || session.status === 'FULL') ? (
          <button
            type="button"
            disabled={actionLoading}
            onClick={() => onStatusChange('IN_PROGRESS')}
            className="min-h-9 rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            Zahájit hru
          </button>
        ) : isHost && session.status === 'IN_PROGRESS' ? (
          <button
            type="button"
            disabled={actionLoading}
            onClick={onOpenFinishModal}
            className="min-h-9 rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            Zapsat výsledky
          </button>
        ) : !isParticipant && freeSlots > 0 && session.status !== 'COMPLETED' ? (
          <button
            type="button"
            disabled={actionLoading}
            onClick={() => onJoinOrLeave('join')}
            className="min-h-9 rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            Připojit se
          </button>
        ) : null}

        {/* Toggle Right Sidebar Button */}
        <button
          type="button"
          onClick={() => setShowSidebar(!showSidebar)}
          aria-label={showSidebar ? 'Skrýt pravý panel' : 'Zobrazit pravý panel'}
          title={showSidebar ? 'Skrýt pravý panel' : 'Zobrazit pravý panel'}
          className={`flex h-9 w-9 items-center justify-center rounded-xl border text-xs transition-colors ${
            showSidebar
              ? 'border-slate-700 bg-slate-800/90 text-white'
              : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          ◫
        </button>

        {/* More Options Dropdown */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Další možnosti stolu"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:text-white transition-colors"
          >
            •••
          </button>
          {menuOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-800 bg-[#0d111a] p-1.5 shadow-2xl z-30 space-y-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setVideoPlacement(videoPlacement === 'center' ? 'sidebar' : 'center')
                  setShowCallPanel(true)
                  setMenuOpen(false)
                }}
                className="w-full text-left rounded-lg px-3 py-2 text-slate-200 hover:bg-slate-800 transition-colors"
              >
                {videoPlacement === 'center' ? '⤡ Připnout hovor do panelu vpravo' : '⤢ Přesunout hovor na střed'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCallPanel(!showCallPanel)
                  setMenuOpen(false)
                }}
                className="w-full text-left rounded-lg px-3 py-2 text-slate-200 hover:bg-slate-800 transition-colors"
              >
                {showCallPanel ? 'Skrýt panel hovoru' : 'Zobrazit panel hovoru'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowChatPanel(!showChatPanel)
                  setMenuOpen(false)
                }}
                className="w-full text-left rounded-lg px-3 py-2 text-slate-200 hover:bg-slate-800 transition-colors"
              >
                {showChatPanel ? 'Skrýt chat u stolu' : 'Zobrazit chat u stolu'}
              </button>
              {isHost && session.status === 'IN_PROGRESS' && (
                <button
                  type="button"
                  onClick={() => {
                    onTogglePause()
                    setMenuOpen(false)
                  }}
                  className="w-full text-left rounded-lg px-3 py-2 text-amber-300 hover:bg-slate-800 transition-colors"
                >
                  {session.gameState?.isPaused ? 'Pokračovat ve hře' : 'Pozastavit hru'}
                </button>
              )}
              {isHost && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    onStatusChange('CANCELLED')
                  }}
                  className="w-full text-left rounded-lg px-3 py-2 text-rose-400 hover:bg-rose-500/10 transition-colors"
                >
                  Zrušit stůl
                </button>
              )}
              {!isHost && isParticipant && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    onJoinOrLeave('leave')
                  }}
                  className="w-full text-left rounded-lg px-3 py-2 text-rose-400 hover:bg-rose-500/10 transition-colors"
                >
                  Opustit stůl
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
