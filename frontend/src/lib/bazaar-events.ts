const UNREAD_CHANGED_EVENT = 'bazaar-unread-changed'

export function notifyBazaarUnreadChanged(): void {
  window.dispatchEvent(new Event(UNREAD_CHANGED_EVENT))
}

export function subscribeBazaarUnreadChanged(listener: () => void): () => void {
  window.addEventListener(UNREAD_CHANGED_EVENT, listener)
  return () => window.removeEventListener(UNREAD_CHANGED_EVENT, listener)
}