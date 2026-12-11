import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { ApiError, api } from '../lib/api'
import type { User } from '../types/api'
import type { PlayerProfileResponse, UpdateProfilePayload } from '../types/profile'

/**
 * Loads the authenticated player's profile & statistics and handles profile editing.
 */
export function usePlayerProfile() {
  const { isAuthenticated, isLoading: isAuthLoading, refreshUser } = useAuth()

  const [profile, setProfile] = useState<PlayerProfileResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const reloadProfile = useCallback(async () => {
    if (!isAuthenticated) {
      setProfile(null)
      setIsLoading(false)
      setError(null)
      return
    }

    setIsLoading(true)
    setError(null)
    try {
      const data = await api.get<PlayerProfileResponse>('/users/me/profile')
      setProfile(data)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Hráčský profil se nepodařilo načíst. Zkontrolujte prosím připojení a zkuste to znovu.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (isAuthLoading) return
    void reloadProfile()
  }, [isAuthLoading, reloadProfile])

  const openEditModal = () => {
    setSaveError(null)
    setIsEditOpen(true)
  }

  const closeEditModal = () => {
    setSaveError(null)
    setIsEditOpen(false)
  }

  const saveProfile = async (payload: UpdateProfilePayload) => {
    setSaveError(null)
    setIsSaving(true)
    try {
      await api.patch<{ user: User }>('/users/me', payload)
      await Promise.all([reloadProfile(), refreshUser()])
      setIsEditOpen(false)
    } catch (err) {
      setSaveError(
        err instanceof ApiError
          ? err.message
          : 'Změny profilu se nepodařilo uložit. Zkuste to prosím znovu.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  return {
    profile,
    isLoading: isAuthLoading || isLoading,
    error,
    isEditOpen,
    isSaving,
    saveError,
    reloadProfile,
    openEditModal,
    closeEditModal,
    saveProfile,
  }
}
