import { useEffect, useId, useState, type FormEvent } from 'react'
import { XIcon } from '../icons'

interface ProfileDeleteModalProps {
  isOpen: boolean
  username: string
  isDeleting: boolean
  errorMessage: string | null
  onClose: () => void
  onConfirm: () => void
}

export function ProfileDeleteModal({
  isOpen,
  username,
  isDeleting,
  errorMessage,
  onClose,
  onConfirm,
}: ProfileDeleteModalProps) {
  const headingId = useId()
  const inputId = useId()
  const [confirmationText, setConfirmationText] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setConfirmationText('')

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isDeleting) {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isDeleting, onClose])

  if (!isOpen) return null

  const isConfirmed = confirmationText.trim() === username

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isConfirmed || isDeleting) return
    onConfirm()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isDeleting) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-slate-900 p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 id={headingId} className="text-lg font-extrabold text-white">
              Opravdu smazat celý profil?
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Tento krok nelze vrátit zpět.
            </p>
          </div>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            aria-label="Zavřít dialog"
            className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-50"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <p className="text-sm leading-relaxed text-slate-300">
            Trvale vymažeme všechny vaše údaje, historii odehraných partií, sbírku her i aktivní
            inzeráty. Pro potvrzení napište svou přezdívku{' '}
            <strong className="text-white">{username}</strong>.
          </p>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              {errorMessage}
            </p>
          )}

          <div>
            <label htmlFor={inputId} className="mb-1.5 block text-xs font-semibold text-slate-300">
              Potvrzení přezdívkou
            </label>
            <input
              id={inputId}
              type="text"
              autoComplete="off"
              disabled={isDeleting}
              value={confirmationText}
              onChange={(event) => setConfirmationText(event.target.value)}
              placeholder={username}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              disabled={isDeleting}
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
            >
              Ponechat profil
            </button>
            <button
              type="submit"
              disabled={!isConfirmed || isDeleting}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isDeleting ? 'Mažu profil…' : 'Trvale smazat profil'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
