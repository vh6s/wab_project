import { useEffect, useState, type FormEvent } from 'react'
import type { ProfilePlayerInfo, UpdateProfilePayload } from '../../types/profile'
import { UserIcon, XIcon } from '../icons'

interface ProfileEditModalProps {
  isOpen: boolean
  player: ProfilePlayerInfo
  isSaving: boolean
  errorMessage: string | null
  onClose: () => void
  onSubmit: (payload: UpdateProfilePayload) => void
}

export function ProfileEditModal({
  isOpen,
  player,
  isSaving,
  errorMessage,
  onClose,
  onSubmit,
}: ProfileEditModalProps) {
  const [username, setUsername] = useState(player.username)
  const [avatarUrl, setAvatarUrl] = useState(player.avatarUrl ?? '')
  const [bio, setBio] = useState(player.bio ?? '')

  useEffect(() => {
    if (!isOpen) return
    setUsername(player.username)
    setAvatarUrl(player.avatarUrl ?? '')
    setBio(player.bio ?? '')
  }, [isOpen, player.avatarUrl, player.bio, player.username])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit({
      username: username.trim(),
      avatarUrl: avatarUrl.trim() || null,
      bio: bio.trim() || null,
    })
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-edit-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="profile-edit-title" className="text-lg font-bold text-white">
            Upravit hráčský profil
          </h2>
          <button
            type="button"
            aria-label="Zavřít úpravu profilu"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-200"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex items-center gap-3.5">
            {avatarUrl.trim() ? (
              <img
                src={avatarUrl.trim()}
                alt={username || player.username}
                className="h-14 w-14 shrink-0 rounded-2xl border border-slate-700 object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-slate-700 bg-slate-950 text-amber-300">
                <UserIcon className="h-6 w-6" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <label htmlFor="profile-avatar" className="mb-1 block text-xs font-medium text-slate-300">
                Odkaz na profilový obrázek (URL)
              </label>
              <input
                id="profile-avatar"
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="profile-username" className="mb-1 block text-xs font-medium text-slate-300">
              Přezdívka *
            </label>
            <input
              id="profile-username"
              type="text"
              required
              minLength={3}
              maxLength={30}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="profile-bio" className="text-xs font-medium text-slate-300">
                O mně
              </label>
              <span className="text-[11px] text-slate-500">{bio.length} / 500</span>
            </div>
            <textarea
              id="profile-bio"
              rows={3}
              maxLength={500}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Jaké deskovky máš nejraději nebo kdy obvykle hraješ..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Zrušit
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {isSaving ? 'Ukládám...' : 'Uložit změny'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
