import { useEffect, useState } from 'react'
import { subscribeBazaarUnreadChanged } from '../lib/bazaar-events'
import { fetchConversations } from '../lib/bazaar-messages-api'
import type { BazaarConversation } from '../types/bazaar-messages'

const POLL_INTERVAL_MS = 8000

export function useBazaarConversations(listingId: string, isEnabled: boolean): BazaarConversation[] {
  const [conversations, setConversations] = useState<BazaarConversation[]>([])

  useEffect(() => {
    if (!isEnabled) return undefined
    let isCancelled = false

    function load() {
      fetchConversations(listingId)
        .then((items) => {
          if (!isCancelled) setConversations(items)
        })
        .catch(() => undefined)
    }

    load()
    const timer = window.setInterval(load, POLL_INTERVAL_MS)
    const unsubscribe = subscribeBazaarUnreadChanged(load)

    return () => {
      isCancelled = true
      window.clearInterval(timer)
      unsubscribe()
    }
  }, [listingId, isEnabled])

  return conversations
}