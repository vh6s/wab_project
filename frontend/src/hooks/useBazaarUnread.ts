import { useEffect, useState } from 'react'
import { subscribeBazaarUnreadChanged } from '../lib/bazaar-events'
import { fetchUnreadNotifications } from '../lib/bazaar-messages-api'
import type { BazaarUnreadThread } from '../types/bazaar-messages'

const POLL_INTERVAL_MS = 15000

interface BazaarUnreadState {
  total: number
  items: BazaarUnreadThread[]
}

export function useBazaarUnread(isEnabled: boolean): BazaarUnreadState {
  const [state, setState] = useState<BazaarUnreadState>({ total: 0, items: [] })

  useEffect(() => {
    if (!isEnabled) return undefined
    let isCancelled = false

    function load() {
      fetchUnreadNotifications()
        .then((data) => {
          if (!isCancelled) setState({ total: data.total, items: data.items })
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
  }, [isEnabled])

  return state
}