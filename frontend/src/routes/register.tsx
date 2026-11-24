import { useEffect, useRef, useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { DiceIcon } from '../components/icons'

export const Route = createFileRoute('/register')({ component: RegisterPage })

function RegisterPage() {
  const { register, isAuthenticated, isLoading, authError } = useAuth()
  const navigate = useNavigate()
  const hasTriggeredRedirect = useRef(false)
  const [redirectError, setRedirectError] = useState<string | null>(null)

  useEffect(() => {
    if (isLoading) return

    if (isAuthenticated) {
      void navigate({ to: '/' })
      return
    }

    if (!hasTriggeredRedirect.current) {
      hasTriggeredRedirect.current = true
      register(`${window.location.origin}/`).catch(() => {
        setRedirectError('Nepodařilo se otevřít registrační stránku. Zkuste to prosím znovu.')
      })
    }
  }, [isLoading, isAuthenticated, register, navigate])

  const displayError = redirectError || authError

  return (
    <div className="flex min-h-[calc(100vh-14rem)] items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8 text-center">
        <div className="space-y-2">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
            <DiceIcon className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">Vytvořit účet</h1>
          <p className="text-sm text-slate-300">
            {isLoading
              ? 'Připravuji registraci...'
              : 'Přesměrováváme vás na vytvoření nového hráčského účtu.'}
          </p>
        </div>

        {displayError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm font-semibold text-rose-200"
          >
            {displayError}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void register(`${window.location.origin}/`)}
            className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors disabled:opacity-50"
          >
            Vytvořit hráčský účet
          </button>

          <Link
            to="/"
            className="block w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 text-sm font-semibold text-slate-300 hover:text-white transition-colors"
          >
            Zpět na úvodní stránku
          </Link>
        </div>

        <div className="border-t border-slate-800 pt-4 text-sm text-slate-300">
          Už máte účet?{' '}
          <Link to="/login" className="font-semibold text-amber-400 hover:underline">
            Přihlaste se zde
          </Link>
        </div>
      </div>
    </div>
  )
}
