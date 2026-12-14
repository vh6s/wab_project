import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { io } from 'socket.io-client'
import { useBazaarUnread } from '../hooks/useBazaarUnread'
import { api } from '../lib/api'
import { notifyBazaarUnreadChanged } from '../lib/bazaar-events'
import type { AppNotification, AppNotificationType } from '../types/api'
import { BazaarUnreadList } from './bazaar/BazaarUnreadList'
import {
  BellIcon,
  ShoppingBagIcon,
  StoreIcon,
  SwordsIcon,
  TrophyIcon,
  UsersIcon,
} from './icons'

interface NotificationListResponse {
  notifications: AppNotification[]
  unreadCount: number
}

function getSocketUrl(): string {
  return typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? window.location.origin
    : 'http://localhost:4000'
}

/** Bazaar messages are shown from their own unread state, not from generic notifications. */
function isBazaarMessageNotification(notification: AppNotification): boolean {
  return notification.type === 'BAZAAR_MESSAGE_RECEIVED'
}

function NotificationTypeIcon({ type }: { type: AppNotificationType }) {
  const iconClass = 'h-4 w-4'
  switch (type) {
    case 'VENUE_OWNER_INVITED':
    case 'VENUE_EMPLOYEE_INVITED':
    case 'VENUE_RESERVATION_CANCELLED':
      return <StoreIcon aria-hidden="true" className={iconClass} />
    case 'TOURNAMENT_STARTED':
    case 'GROUP_TOURNAMENT_CREATED':
      return <TrophyIcon aria-hidden="true" className={iconClass} />
    case 'SESSION_PLAYER_JOINED':
      return <SwordsIcon aria-hidden="true" className={iconClass} />
    case 'GROUP_SESSION_CREATED':
    default:
      return <UsersIcon aria-hidden="true" className={iconClass} />
  }
}

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isMarkingAll, setIsMarkingAll] = useState(false)
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const bazaarUnread = useBazaarUnread(true)

  const loadNotifications = useCallback(async (showLoading: boolean) => {
    if (showLoading) setIsLoading(true)
    try {
      const result = await api.get<NotificationListResponse>('/notifications')
      const visible = result.notifications.filter((item) => !isBazaarMessageNotification(item))
      const hiddenUnreadCount = result.notifications.filter(
        (item) => isBazaarMessageNotification(item) && !item.readAt
      ).length
      setNotifications(visible)
      setUnreadCount(Math.max(0, result.unreadCount - hiddenUnreadCount))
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

    const token = api.getToken()
    const socket = token
      ? io(getSocketUrl(), {
          auth: (callback) => callback({ token: api.getToken() }),
          transports: ['websocket', 'polling'],
          reconnectionAttempts: 5,
        })
      : null

    socket?.on('notification:new', (incoming: AppNotification) => {
      if (isBazaarMessageNotification(incoming)) {
        notifyBazaarUnreadChanged()
        return
      }
      setNotifications((current) => {
        if (current.some((item) => item.id === incoming.id)) return current
        return [incoming, ...current].slice(0, 25)
      })
      if (!incoming.readAt) {
        setUnreadCount((count) => count + 1)
      }
    })

    return () => {
      window.clearInterval(intervalId)
      socket?.disconnect()
    }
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

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || isMarkingAll) return
    setIsMarkingAll(true)
    try {
      await api.patch<{ updatedCount: number }>('/notifications/read-all')
      const now = new Date().toISOString()
      setNotifications((current) =>
        current.map((item) => (item.readAt ? item : { ...item, readAt: now }))
      )
      setUnreadCount(0)
      setErrorMessage(null)
    } catch {
      setErrorMessage('Upozornění se nepodařilo označit jako přečtená. Zkuste to prosím znovu.')
    } finally {
      setIsMarkingAll(false)
    }
  }

  const handleOpenNotification = async (notification: AppNotification) => {
    try {
      if (!notification.readAt) {
        const result = await api.patch<{ notification: AppNotification }>(
          `/notifications/${notification.id}/read`
        )
        setNotifications((current) =>
          current.map((item) => (item.id === notification.id ? result.notification : item))
        )
        setUnreadCount((current) => Math.max(0, current - 1))
      }
      setIsOpen(false)

      if (notification.type === 'VENUE_EMPLOYEE_INVITED') {
        await navigate({ to: '/venues/manage' })
      } else if (notification.type === 'VENUE_RESERVATION_CANCELLED') {
        await navigate({ to: '/venues/loans' })
      } else if (
        (notification.type === 'GROUP_SESSION_CREATED' ||
          notification.type === 'SESSION_PLAYER_JOINED') &&
        notification.sessionId
      ) {
        await navigate({
          to: '/sessions/$sessionId',
          params: { sessionId: notification.sessionId },
        })
      } else if (
        (notification.type === 'GROUP_TOURNAMENT_CREATED' ||
          notification.type === 'TOURNAMENT_STARTED') &&
        notification.tournamentId
      ) {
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

  const totalUnread = unreadCount + bazaarUnread.total
  const hasBazaarUnread = bazaarUnread.items.length > 0

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setIsOpen((current) => !current)
          if (!isOpen) void loadNotifications(false)
        }}
        aria-label={totalUnread > 0 ? `Upozornění, ${totalUnread} nepřečtených` : 'Upozornění'}
        aria-expanded={isOpen}
        aria-controls="navbar-notifications"
        className="relative flex h-9 w-9 items-center justify-center text-slate-300 transition-colors hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
      >
        <BellIcon className="h-5 w-5" />
        {totalUnread > 0 && (
          <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-rose-500 px-1 text-center text-[10px] font-bold leading-4 text-white">
            {totalUnread > 99 ? '99+' : totalUnread}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          id="navbar-notifications"
          aria-label="Upozornění"
          className="absolute right-0 z-50 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/95 shadow-2xl backdrop-blur"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
            <h2 className="text-sm font-bold text-white">Upozornění</h2>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={isMarkingAll}
                onClick={() => void handleMarkAllRead()}
                className="text-xs font-semibold text-amber-400 transition-colors hover:text-amber-300 disabled:opacity-50"
              >
                {isMarkingAll ? 'Označuji…' : 'Označit vše'}
              </button>
            )}
          </div>

          {hasBazaarUnread && (
            <div className="border-b border-slate-800 p-2">
              <h3 className="flex items-center gap-1.5 px-2 pb-1 pt-1 text-xs font-bold uppercase tracking-wide text-slate-400">
                <ShoppingBagIcon aria-hidden="true" className="h-3.5 w-3.5" />
                Zprávy z bazaru
              </h3>
              <BazaarUnreadList threads={bazaarUnread.items} onNavigate={() => setIsOpen(false)} />
            </div>
          )}

          {errorMessage && (
            <p role="alert" className="px-4 py-3 text-sm text-rose-300">
              {errorMessage}
            </p>
          )}
          {isLoading ? (
            <p className="px-4 py-5 text-center text-sm text-slate-400">Načítání…</p>
          ) : notifications.length === 0 ? (
            !hasBazaarUnread && (
              <p className="px-4 py-5 text-center text-sm text-slate-400">
                Zatím nemáte žádná upozornění.
              </p>
            )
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
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                        notification.readAt
                          ? 'border-slate-800 bg-slate-900 text-slate-500'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                      }`}
                    >
                      <NotificationTypeIcon type={notification.type} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-slate-100">
                          {notification.title}
                        </span>
                        {!notification.readAt && (
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 shrink-0 rounded-full bg-amber-400"
                          />
                        )}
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