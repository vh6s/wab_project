import { useCallback, useEffect, useState } from 'react'
import { registerAppServiceWorker, type UpdateTrigger } from '../lib/pwa'

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed'
    platform: string
  }>
  prompt: () => Promise<void>
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as NavigatorWithStandalone
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  )
}

function detectIosSafari(): boolean {
  if (typeof window === 'undefined') return false
  const ua = window.navigator.userAgent
  const isIosDevice = /iPad|iPhone|iPod/.test(ua)
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)
  return isIosDevice && isSafari
}

export interface PwaInstallState {
  isOnline: boolean
  isStandalone: boolean
  isIosSafari: boolean
  canInstall: boolean
  isIosGuideOpen: boolean
  hasUpdateAvailable: boolean
  isUpdateDismissed: boolean
  promptInstall: () => Promise<void>
  openIosGuide: () => void
  closeIosGuide: () => void
  applyUpdate: () => void
  dismissUpdateBanner: () => void
}

export function usePwaInstall(): PwaInstallState {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator === 'undefined' ? true : navigator.onLine
  )
  const [isStandalone, setIsStandalone] = useState<boolean>(() => detectStandalone())
  const [isIosSafari] = useState<boolean>(() => detectIosSafari())
  const [isIosGuideOpen, setIsIosGuideOpen] = useState(false)
  const [pendingUpdateTrigger, setPendingUpdateTrigger] = useState<UpdateTrigger | null>(null)
  const [isUpdateDismissed, setIsUpdateDismissed] = useState(false)

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as BeforeInstallPromptEvent)
    }

    const handleAppInstalled = () => {
      setDeferredPrompt(null)
      setIsStandalone(true)
      setIsIosGuideOpen(false)
    }

    const mediaQuery = window.matchMedia('(display-mode: standalone)')
    const handleDisplayModeChange = () => setIsStandalone(detectStandalone())

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)
    mediaQuery.addEventListener('change', handleDisplayModeChange)

    const cleanupWorker = registerAppServiceWorker((trigger) => {
      setPendingUpdateTrigger(() => trigger)
      setIsUpdateDismissed(false)
    })

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
      mediaQuery.removeEventListener('change', handleDisplayModeChange)
      cleanupWorker()
    }
  }, [])

  const promptInstall = useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt()
      const choice = await deferredPrompt.userChoice
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null)
      }
      return
    }
    if (isIosSafari && !isStandalone) {
      setIsIosGuideOpen(true)
    }
  }, [deferredPrompt, isIosSafari, isStandalone])

  const openIosGuide = useCallback(() => setIsIosGuideOpen(true), [])
  const closeIosGuide = useCallback(() => setIsIosGuideOpen(false), [])
  const dismissUpdateBanner = useCallback(() => setIsUpdateDismissed(true), [])

  const applyUpdate = useCallback(() => {
    if (pendingUpdateTrigger) {
      pendingUpdateTrigger()
    }
  }, [pendingUpdateTrigger])

  const canInstall = !isStandalone && (Boolean(deferredPrompt) || isIosSafari)

  return {
    isOnline,
    isStandalone,
    isIosSafari,
    canInstall,
    isIosGuideOpen,
    hasUpdateAvailable: Boolean(pendingUpdateTrigger),
    isUpdateDismissed,
    promptInstall,
    openIosGuide,
    closeIosGuide,
    applyUpdate,
    dismissUpdateBanner,
  }
}
