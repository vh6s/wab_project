import { useEffect, useState } from 'react'
import { subscribeBazaarUnreadChanged } from '../lib/bazaar-events'
import { fetchChatSummary } from '../lib/bazaar-messages-api'
import type { BazaarChatSummary } from '../types/bazaar-messages'

const POLL_INTERVAL_MS = 10000

export function useBazaarChatSummary(listingId: string, isEnabled: boolean): BazaarChatSummary | null {
  const [summary, setSummary] = useState<BazaarChatSummary | null>(null)

  useEffect(() => {
    if (!isEnabled) return undefined
    let isCancelled = false

    function load() {
      fetchChatSummary(listingId)
        .then((data) => {
          if (!isCancelled) setSummary(data)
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

  return summary
}