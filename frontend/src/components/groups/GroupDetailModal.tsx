import { useEffect, useState } from 'react'
import { LockIcon, UserIcon, UsersIcon, XIcon } from '../icons'
import { useAuth } from '../../context/AuthContext'
import { api, ApiError } from '../../lib/api'
import type { GameGroup } from '../../types/api'

interface GroupDetailModalProps {
  group: GameGroup
  onClose: () => void
  onJoined: () => void
}

export function GroupDetailModal({ group, onClose, onJoined }: GroupDetailModalProps) {
  const { isAuthenticated, login } = useAuth()
  const [passcode, setPasscode] = useState('')
  const [memberCount, setMemberCount] = useState(group._count.members)
  const [hasJoined, setHasJoined] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [hasAvatarError, setHasAvatarError] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isSubmitting, onClose])

  const handleJoin = async () => {
    if (!isAuthenticated) {
      try {
        await login()
      } catch {
        setError('Nepodařilo se zahájit přihlášení. Zkuste to prosím znovu.')
      }
      return
    }

    setError(null)
    setIsSubmitting(true)

    try {
      await api.post(`/groups/${group.id}/join`, {
        ...(group.visibility === 'PRIVATE' ? { passcode } : {}),
      })
      setMemberCount((count) => count + 1)
      setHasJoined(true)
      onJoined()
    } catch (err: unknown) {
      if (
        err instanceof ApiError &&
        err.status === 403 &&
        group.visibility === 'PRIVATE' &&
        err.message.includes('private group')
      ) {
        setError('Heslo není správné. Zkuste to znovu.')
      } else if (err instanceof ApiError && err.status === 409) {
        setHasJoined(true)
        setError(null)
      } else if (err instanceof ApiError && err.status === 401) {
        setError('Přihlášení vypršelo. Přihlaste se znovu a opakujte akci.')
      } else if (err instanceof ApiError && err.status === 403) {
        setError('Ke skupině se nyní nemůžete připojit.')
      } else if (err instanceof ApiError && err.status === 404) {
        setError('Tuto skupinu se nepodařilo najít. Obnovte seznam skupin a zkuste to znovu.')
      } else {
        setError('Nepodařilo se připojit ke skupině. Zkuste to prosím znovu.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const createdDate = new Date(group.createdAt).toLocaleDateString('cs-CZ', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="group-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-sm"
    >
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="space-y-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
                group.visibility === 'PRIVATE'
                  ? 'bg-slate-700/70 text-slate-200'
                  : 'bg-amber-500/15 text-amber-400'
              }`}
            >
              {group.visibility === 'PRIVATE' && (
                <LockIcon aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              {group.visibility === 'PRIVATE' ? 'Soukromá skupina' : 'Veřejná skupina'}
            </span>
            <h2 id="group-detail-title" className="text-2xl font-extrabold text-white sm:text-3xl">
              {group.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            autoFocus
            aria-label="Zavřít detail skupiny"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:opacity-50"
          >
            <XIcon aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-8 sm:grid-cols-[1fr_auto]">
          <div className="space-y-5">
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">Popis</h3>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                {group.description || 'Tato skupina zatím nemá žádný popis.'}
              </p>
            </section>

            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">Počet členů</h3>
              <p className="mt-1.5 inline-flex items-center gap-2 text-lg font-semibold text-white">
                <UsersIcon aria-hidden="true" className="h-5 w-5 text-amber-400" />
                {memberCount} {memberCount === 1 ? 'člen' : 'členů'}
              </p>
            </section>

            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">Vytvořeno</h3>
              <p className="mt-1.5 text-sm font-medium text-slate-200">{createdDate}</p>
            </section>
          </div>

          <aside className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950 p-4 sm:min-w-48 sm:flex-col sm:justify-center sm:text-center">
            {group.owner.avatarUrl && !hasAvatarError ? (
              <img
                src={group.owner.avatarUrl}
                alt={`Profilový obrázek uživatele ${group.owner.username}`}
                onError={() => setHasAvatarError(true)}
                className="h-16 w-16 rounded-full border border-slate-700 object-cover"
              />
            ) : (
              <span className="flex h-16 w-16 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-slate-300">
                <UserIcon aria-hidden="true" className="h-8 w-8" />
              </span>
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Vlastník skupiny
              </p>
              <p className="mt-1 text-sm font-bold text-white">{group.owner.username}</p>
            </div>
          </aside>
        </div>

        <div className="mt-7 border-t border-slate-800 pt-5">
          {isAuthenticated && group.visibility === 'PRIVATE' && !hasJoined && (
            <div className="mb-3 space-y-1.5">
              <label htmlFor="group-join-passcode" className="block text-sm font-medium text-slate-200">
                Heslo skupiny
              </label>
              <input
                id="group-join-passcode"
                type="password"
                required
                minLength={6}
                maxLength={128}
                autoComplete="current-password"
                value={passcode}
                onChange={(event) => setPasscode(event.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                placeholder="Zadejte heslo skupiny"
              />
            </div>
          )}

          {error && (
            <p role="alert" className="mb-3 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
              {error}
            </p>
          )}

          {hasJoined ? (
            <p
              role="status"
              className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-center text-sm font-semibold text-emerald-200"
            >
              Jste členem této skupiny.
            </p>
          ) : (
            <button
              type="button"
              onClick={() => void handleJoin()}
              disabled={isSubmitting || (isAuthenticated && group.visibility === 'PRIVATE' && passcode.length < 6)}
              className="w-full rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting
                ? 'Připojuji...'
                : isAuthenticated
                  ? 'Připojit se ke skupině'
                  : 'Přihlásit se a připojit'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
