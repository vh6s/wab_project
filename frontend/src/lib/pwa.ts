export type UpdateTrigger = () => void

export function registerAppServiceWorker(onUpdateAvailable: (trigger: UpdateTrigger) => void): () => void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return () => {}
  }

  let isDisposed = false
  let hasReloaded = false

  const handleControllerChange = () => {
    if (hasReloaded) return
    hasReloaded = true
    window.location.reload()
  }

  navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange)

  const notifyWaiting = (worker: ServiceWorker) => {
    if (isDisposed) return
    onUpdateAvailable(() => {
      worker.postMessage({ type: 'SKIP_WAITING' })
    })
  }

  const registerWorker = async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
      if (isDisposed) return

      if (registration.waiting && navigator.serviceWorker.controller) {
        notifyWaiting(registration.waiting)
      }

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing
        if (!installing) return

        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            notifyWaiting(installing)
          }
        })
      })
    } catch {
      // Offline or restricted browser mode: keep app functional without registration
    }
  }

  void registerWorker()

  return () => {
    isDisposed = true
    navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange)
  }
}
