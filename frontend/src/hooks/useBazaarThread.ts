import { useCallback, useEffect, useState } from 'react'
import { notifyBazaarUnreadChanged } from '../lib/bazaar-events'
import { fetchMessages } from '../lib/bazaar-messages-api'
import type { BazaarMessage } from '../types/bazaar-messages'

const POLL_INTERVAL_MS = 5000

interface UseBazaarThreadResult {
  messages: BazaarMessage[]
  hasError: boolean
  refresh: () => void
}

export function useBazaarThread(
  listingId: string,
  buyerId: string | undefined,
  currentUserId: string
): UseBazaarThreadResult {
  const [messages, setMessages] = useState<BazaarMessage[]>([])
  const [hasError, setHasError] = useState(false)
  const [reloadCounter, setReloadCounter] = useState(0)

  useEffect(() => {
    let isCancelled = false

    function load() {
      fetchMessages(listingId, buyerId)
        .then((items) => {
          if (isCancelled) return
          setMessages(items)
          setHasError(false)
          // The server marks incoming messages as read when the thread is loaded.
          if (items.some((message) => message.senderId !== currentUserId && message.readAt === null)) {
            notifyBazaarUnreadChanged()
          }
        })
        .catch(() => {
          if (!isCancelled) setHasError(true)
        })
    }

    load()
    const timer = window.setInterval(load, POLL_INTERVAL_MS)

    return () => {
      isCancelled = true
      window.clearInterval(timer)
    }
  }, [listingId, buyerId, currentUserId, reloadCounter])

  const refresh = useCallback(() => setReloadCounter((counter) => counter + 1), [])

  return { messages, hasError, refresh }
}