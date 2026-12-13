import { useEffect, useState, type FormEvent } from 'react'
import { api, ApiError } from '../../lib/api'
import type { GameGroup } from '../../types/api'

interface GroupCreateModalProps {
  onClose: () => void
  onCreated: (group: GameGroup) => void
}

export function GroupCreateModal({ onClose, onCreated }: GroupCreateModalProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [visibility, setVisibility] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC')
  const [passcode, setPasscode] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    if (name.trim().length < 3) {
      setError('Název skupiny musí mít alespoň 3 znaky.')
      return
    }
    setIsSubmitting(true)

    try {
      const res = await api.post<{ group: GameGroup }>('/groups', {
        name: name.trim(),
        description: description.trim() || undefined,
        visibility,
        ...(visibility === 'PRIVATE' ? { passcode } : {}),
      })
      onCreated(res.group)
    } catch (err: unknown) {
      setError(
        err instanceof ApiError
          ? 'Skupinu se nepodařilo vytvořit. Zkontrolujte zadané údaje a zkuste to znovu.'
          : 'Něco se pokazilo. Zkuste to prosím znovu.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-group-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-sm"
    >
      <div className="my-auto w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h2 id="create-group-title" className="text-xl font-bold text-white">
              Vytvořit herní skupinu
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Založte místo pro hráče se společnými zájmy.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Zavřít okno"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="group-name" className="block text-sm font-medium text-slate-200">
              Název skupiny
            </label>
            <input
              id="group-name"
              type="text"
              required
              autoFocus
              minLength={3}
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
              placeholder="Například Brněnští hráči"
            />
            <p className="text-xs text-slate-500">3 až 80 znaků</p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="group-description" className="block text-sm font-medium text-slate-200">
              Popis <span className="font-normal text-slate-400">(nepovinné)</span>
            </label>
            <textarea
              id="group-description"
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
              placeholder="Napište, pro koho skupina je a co společně hrajete."
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-slate-200">Viditelnost skupiny</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex cursor-pointer gap-3 rounded-xl border border-slate-700 bg-slate-950 p-3.5 has-[:checked]:border-amber-500/70 has-[:checked]:bg-amber-500/5">
                <input
                  type="radio"
                  name="group-visibility"
                  value="PUBLIC"
                  checked={visibility === 'PUBLIC'}
                  onChange={() => setVisibility('PUBLIC')}
                  className="mt-0.5 accent-amber-500"
                />
                <span>
                  <span className="block text-sm font-semibold text-white">Veřejná</span>
                  <span className="mt-0.5 block text-xs text-slate-400">
                    Zobrazí se v seznamu skupin.
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer gap-3 rounded-xl border border-slate-700 bg-slate-950 p-3.5 has-[:checked]:border-amber-500/70 has-[:checked]:bg-amber-500/5">
                <input
                  type="radio"
                  name="group-visibility"
                  value="PRIVATE"
                  checked={visibility === 'PRIVATE'}
                  onChange={() => setVisibility('PRIVATE')}
                  className="mt-0.5 accent-amber-500"
                />
                <span>
                  <span className="block text-sm font-semibold text-white">Soukromá</span>
                  <span className="mt-0.5 block text-xs text-slate-400">
                    Pro připojení je potřeba heslo.
                  </span>
                </span>
              </label>
            </div>
          </fieldset>

          {visibility === 'PRIVATE' && (
            <div className="space-y-1.5">
              <label htmlFor="group-passcode" className="block text-sm font-medium text-slate-200">
                Heslo skupiny
              </label>
              <input
                id="group-passcode"
                type="password"
                required
                minLength={6}
                maxLength={128}
                autoComplete="new-password"
                value={passcode}
                onChange={(event) => setPasscode(event.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                placeholder="Zadejte alespoň 6 znaků"
              />
              <p className="text-xs text-slate-500">6 až 128 znaků</p>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-800 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Zrušit
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? 'Vytvářím...' : 'Vytvořit skupinu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
