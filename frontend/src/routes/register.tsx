import { useState, type FormEvent } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useAuth } from '../context/AuthContext'
import { DiceIcon } from '../components/icons'
import { ApiError } from '../lib/api'

export const Route = createFileRoute('/register')({ component: RegisterPage })

function RegisterPage() {
  const { register, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'USER' | 'BUSINESS_OWNER'>('USER')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  if (isAuthenticated) {
    navigate({ to: '/' })
    return null
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      await register(email, username, password, role)
      navigate({ to: '/' })
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.details && err.details.length > 0) {
          setError(err.details.map((d) => d.message).join(', '))
        } else {
          setError(err.message)
        }
      } else {
        setError('Nepodařilo se vytvořit účet. Zkontrolujte prosím zadané údaje.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-14rem)] items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
            <DiceIcon className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">Vytvořit účet</h1>
          <p className="text-sm text-slate-300">
            Získejte přístup k herním stolům, sbírce her a herním pluginům.
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm font-semibold text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-semibold text-slate-200">Typ účtu</legend>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                aria-pressed={role === 'USER'}
                onClick={() => setRole('USER')}
                className={`rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                  role === 'USER'
                    ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:text-white'
                }`}
              >
                Hráč
              </button>
              <button
                type="button"
                aria-pressed={role === 'BUSINESS_OWNER'}
                onClick={() => setRole('BUSINESS_OWNER')}
                className={`rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                  role === 'BUSINESS_OWNER'
                    ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:text-white'
                }`}
              >
                Herna / Klub
              </button>
            </div>
          </fieldset>

          <div>
            <label htmlFor="reg-username" className="block text-sm font-semibold text-slate-200 mb-1.5">
              Uživatelské jméno
            </label>
            <input
              id="reg-username"
              type="text"
              required
              minLength={3}
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Např. Honza"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-semibold text-slate-200 mb-1.5">
              E-mailová adresa
            </label>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="hrac@priklad.cz"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-sm font-semibold text-slate-200 mb-1.5">
              Heslo (alespoň 6 znaků)
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Zadejte heslo"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors disabled:opacity-50"
          >
            {loading ? 'Vytvářím účet...' : 'Dokončit registraci'}
          </button>
        </form>

        <div className="border-t border-slate-800 pt-4 text-center text-sm text-slate-300">
          Už máte účet?{' '}
          <Link to="/login" className="font-semibold text-amber-400 hover:underline">
            Přihlaste se zde
          </Link>
        </div>
      </div>
    </div>
  )
}
