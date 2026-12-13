import { useEffect } from 'react'
import { usePwa } from '../../context/PwaContext'
import { DownloadIcon, XIcon } from '../icons'

export function PwaStatusBar() {
  const {
    isOnline,
    hasUpdateAvailable,
    isUpdateDismissed,
    isIosGuideOpen,
    applyUpdate,
    dismissUpdateBanner,
    closeIosGuide,
  } = usePwa()

  useEffect(() => {
    if (!isIosGuideOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeIosGuide()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isIosGuideOpen, closeIosGuide])

  return (
    <>
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-amber-500/30 bg-amber-500/15 px-4 py-2 text-center text-xs font-medium text-amber-200"
        >
          Jste bez připojení k internetu. Některé funkce nemusí být dostupné.
        </div>
      )}

      {hasUpdateAvailable && !isUpdateDismissed && (
        <aside
          aria-label="Dostupná aktualizace aplikace"
          className="fixed bottom-20 left-4 right-4 z-50 sm:left-auto sm:max-w-sm lg:bottom-5"
        >
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-slate-900/95 p-3.5 shadow-2xl backdrop-blur">
            <div className="min-w-0">
              <p className="text-xs font-bold text-white">Je připravena nová verze</p>
              <p className="text-xs text-slate-300">Obnovte stránku pro načtení novinek.</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={applyUpdate}
                className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400"
              >
                Obnovit
              </button>
              <button
                type="button"
                onClick={dismissUpdateBanner}
                aria-label="Skrýt upozornění na aktualizaci"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </aside>
      )}

      {isIosGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                  <DownloadIcon className="h-5 w-5" />
                </span>
                <div>
                  <h2 id="ios-install-title" className="text-base font-bold text-white">
                    Přidat Deskoverz na plochu
                  </h2>
                  <p className="text-xs text-slate-400">Rychlý přístup jedním klepnutím</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeIosGuide}
                aria-label="Zavřít návod"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>

            <ol className="space-y-2.5 text-sm text-slate-200">
              <li className="rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5">
                1. Klepněte na tlačítko <strong className="text-amber-300">Sdílet</strong> ve spodní liště prohlížeče.
              </li>
              <li className="rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5">
                2. V nabídce vyberte možnost <strong className="text-amber-300">Přidat na plochu</strong>.
              </li>
            </ol>

            <button
              type="button"
              onClick={closeIosGuide}
              className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
            >
              Rozumím
            </button>
          </div>
        </div>
      )}
    </>
  )
}
