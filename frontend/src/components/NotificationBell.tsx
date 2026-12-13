import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { api } from '../lib/api'
import type { AppNotification } from '../types/api'
import { BellIcon } from './icons'

interface NotificationListResponse {
  notifications: AppNotification[]
  unreadCount: number
}

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  const loadNotifications = useCallback(async (showLoading: boolean) => {
    if (showLoading) setIsLoading(true)
    try {
      const result = await api.get<NotificationListResponse>('/notifications')
      setNotifications(result.notifications)
      setUnreadCount(result.unreadCount)
      setErrorMessage(null)
    } catch {
      setErrorMessage('Upozornění se nepodařilo načíst. Zkuste to prosím znovu.')
    } finally {
      if (showLoading) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadNotifications(true)
    const intervalId = window.setInterval(() => void loadNotifications(false), 30_000)
    return () => window.clearInterval(intervalId)
  }, [loadNotifications])

  useEffect(() => {
    if (!isOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const handleOpenNotification = async (notification: AppNotification) => {
    try {
      if (!notification.readAt) {
        const result = await api.patch<{ notification: AppNotification }>(
          `/notifications/${notification.id}/read`
        )
        setNotifications((current) =>
          current.map((item) => item.id === notification.id ? result.notification : item)
        )
        setUnreadCount((current) => Math.max(0, current - 1))
      }
      setIsOpen(false)
      if (notification.type === 'GROUP_SESSION_CREATED' && notification.sessionId) {
        await navigate({
          to: '/sessions/$sessionId',
          params: { sessionId: notification.sessionId },
        })
      } else if (notification.type === 'GROUP_TOURNAMENT_CREATED' && notification.tournamentId) {
        await navigate({
          to: '/tournaments/$tournamentId',
          params: { tournamentId: notification.tournamentId },
        })
      } else if (notification.venueProfileId) {
        await navigate({
          to: '/venues/manage/$venueProfileId',
          params: { venueProfileId: notification.venueProfileId },
        })
      } else if (notification.groupId) {
        await navigate({
          to: '/community/$groupId',
          params: { groupId: notification.groupId },
        })
      }
    } catch {
      setErrorMessage('Upozornění se nepodařilo otevřít. Zkuste to prosím znovu.')
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setIsOpen((current) => !current)
          if (!isOpen) void loadNotifications(false)
        }}
        aria-label={unreadCount > 0 ? `Upozornění, ${unreadCount} nepřečtených` : 'Upozornění'}
        aria-expanded={isOpen}
        aria-controls="navbar-notifications"
        className="relative flex h-9 w-9 items-center justify-center text-slate-300 transition-colors hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
      >
        <BellIcon className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-rose-500 px-1 text-center text-[10px] font-bold leading-4 text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          id="navbar-notifications"
          aria-label="Upozornění"
          className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/95 shadow-2xl backdrop-blur"
        >
          <h2 className="border-b border-slate-800 px-4 py-3 text-sm font-bold text-white">
            Upozornění
          </h2>
          {errorMessage && (
            <p role="alert" className="px-4 py-3 text-sm text-rose-300">
              {errorMessage}
            </p>
          )}
          {isLoading ? (
            <p className="px-4 py-5 text-center text-sm text-slate-400">Načítání…</p>
          ) : notifications.length === 0 ? (
            <p className="px-4 py-5 text-center text-sm text-slate-400">
              Zatím nemáte žádná upozornění.
            </p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {notifications.map((notification) => (
                <li key={notification.id} className="border-b border-slate-800 last:border-0">
                  <button
                    type="button"
                    onClick={() => void handleOpenNotification(notification)}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-900"
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        notification.readAt ? 'bg-slate-700' : 'bg-amber-400'
                      }`}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-slate-100">
                        {notification.title}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-slate-400">
                        {notification.message}
                      </span>
                      <time
                        dateTime={notification.createdAt}
                        className="mt-1.5 block text-[11px] text-slate-500"
                      >
                        {new Date(notification.createdAt).toLocaleString('cs-CZ', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </time>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
