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
        setError('Nepodařilo se vytvořit účet. Zkontrolujte údaje.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-16rem)] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8 rounded-3xl border border-slate-800 bg-slate-900/80 p-8 backdrop-blur-xl shadow-2xl">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-indigo-600 shadow-lg shadow-amber-500/20">
            <DiceIcon className="h-7 w-7 text-white" />
          </div>
          <h2 className="mt-4 text-2xl font-black tracking-tight text-white">
            Přidejte se do komunity
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Získejte přístup k sezením, deníku her a bazaru
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-400 flex items-center gap-2">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Typ účtu
            </label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole('USER')}
                className={`rounded-xl border p-2.5 text-xs font-semibold transition-all ${
                  role === 'USER'
                    ? 'border-amber-500 bg-amber-500/20 text-amber-400'
                    : 'border-slate-700 bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                🎲 Hráč
              </button>
              <button
                type="button"
                onClick={() => setRole('BUSINESS_OWNER')}
                className={`rounded-xl border p-2.5 text-xs font-semibold transition-all ${
                  role === 'BUSINESS_OWNER'
                    ? 'border-indigo-500 bg-indigo-500/20 text-indigo-400'
                    : 'border-slate-700 bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                🏪 Herna / Podnik
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Uživatelské jméno
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="napr. MeepleMaster"
              className="mt-1.5 block w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              E-mailová adresa
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="hrac@deskoverz.cz"
              className="mt-1.5 block w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Heslo (min. 6 znaků)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 block w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:from-amber-400 hover:to-amber-500 transition-all disabled:opacity-50"
          >
            {loading ? 'Vytvářím účet...' : 'Dokončit registraci'}
          </button>
        </form>

        <div className="text-center text-xs text-slate-400 border-t border-slate-800 pt-4">
          Už máte účet?{' '}
          <Link to="/login" className="font-semibold text-amber-400 hover:underline">
            Přihlaste se zde
          </Link>
        </div>
      </div>
    </div>
  )
}

