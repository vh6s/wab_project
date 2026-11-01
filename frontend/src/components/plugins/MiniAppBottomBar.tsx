import { Link } from '@tanstack/react-router'

export interface MiniAppBottomBarProps {
  currentStep: 1 | 2
  submitError: string | null
  onDismissError: () => void
  onCancelClick: (e: React.MouseEvent<HTMLAnchorElement>) => void
  onProceedToStep2: () => void
  onBackToStep1: () => void
  submitting: boolean
  isSubmitDisabled: boolean
}

export function MiniAppBottomBar({
  currentStep,
  submitError,
  onDismissError,
  onCancelClick,
  onProceedToStep2,
  onBackToStep1,
  submitting,
  isSubmitDisabled,
}: MiniAppBottomBarProps) {
  return (
    <div className="sticky bottom-4 z-30 space-y-2">
      {submitError && (
        <div className="bg-rose-950/90 border border-rose-500/50 rounded-xl p-3 px-4 text-xs font-semibold text-rose-200 flex items-center justify-between gap-2 shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom-2">
          <div className="flex items-center gap-2">
            <span className="text-base shrink-0">⚠️</span>
            <span>{submitError}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="text-rose-400 hover:text-white px-1.5 py-0.5 rounded text-sm transition-colors shrink-0"
            title="Zavřít upozornění"
          >
            ✕
          </button>
        </div>
      )}

      <div className="bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-2xl p-3 px-5 shadow-2xl flex items-center justify-between gap-4">
        {currentStep === 1 ? (
          <>
            <Link
              to="/plugins"
              onClick={onCancelClick}
              className="text-xs font-semibold text-slate-400 hover:text-rose-400 transition-colors px-2 py-1.5"
            >
              Zrušit
            </Link>

            <button
              type="button"
              onClick={onProceedToStep2}
              className="rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-7 py-2.5 text-xs shadow-md shadow-amber-500/20 flex items-center gap-2 active:scale-95 transition-all"
            >
              <span>Pokračovat</span>
              <span>➔</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onBackToStep1}
              className="text-xs font-semibold text-slate-400 hover:text-white transition-colors px-2 py-1.5 flex items-center gap-1.5"
            >
              <span>←</span>
              <span>Zpět</span>
            </button>

            <button
              type="submit"
              form="miniapp-submit-form"
              disabled={submitting || isSubmitDisabled}
              className="rounded-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold px-7 py-2.5 text-xs shadow-lg shadow-amber-500/20 flex items-center gap-2 active:scale-95 transition-all disabled:opacity-50"
            >
              <span>{submitting ? 'Odesílám...' : 'Odeslat ke schválení'}</span>
              <span>➔</span>
            </button>
          </>
        )}
      </div>
    </div>
  )
}

