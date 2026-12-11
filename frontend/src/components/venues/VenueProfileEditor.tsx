import { useEffect, useState, type FormEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { VenueProfileDetailsFields, type VenueProfileFormValues } from './VenueProfileDetailsFields'
import { VenueProfileGamesEditor, type VenueGameDraft } from './VenueProfileGamesEditor'
import { VenueTeamManager } from './VenueTeamManager'
import { VenueBookingSettingsEditor } from './VenueBookingSettingsEditor'
import { VenueGameLoansList } from './VenueGameLoansList'
import { VenueStatisticsPanel } from './VenueStatisticsPanel'
import {
  VenueManageTabs,
  type VenueManageTab,
  type VenueManageTabId,
} from './VenueManageTabs'
import { ApiError, api } from '../../lib/api'
import type { VenueProfile } from '../../types/venue'

interface VenueProfileEditorProps {
  venueProfileId: string
}

export function VenueProfileEditor({ venueProfileId }: VenueProfileEditorProps) {
  const [venueProfile, setVenueProfile] = useState<VenueProfile | null>(null)
  const [activeTab, setActiveTab] = useState<VenueManageTabId>('settings')
  const [form, setForm] = useState<VenueProfileFormValues>({
    name: '',
    description: '',
    address: '',
    city: '',
    contactEmail: '',
    phone: '',
    website: '',
  })
  const [games, setGames] = useState<VenueGameDraft[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    setActiveTab('settings')
    setVenueProfile(null)
    setErrorMessage(null)
    api
      .get<{ venueProfiles: VenueProfile[] }>('/venues/mine')
      .then(({ venueProfiles }) => {
        if (isCancelled) return
        const profile = venueProfiles.find((item) => item.id === venueProfileId)
        if (!profile) {
          setErrorMessage('Tuto hernu se nepodařilo najít ve vašich profilech.')
          return
        }
        setVenueProfile(profile)
        setForm({
          name: profile.name,
          description: profile.description ?? '',
          address: profile.address ?? '',
          city: profile.city ?? '',
          contactEmail: profile.contactEmail ?? '',
          phone: profile.phone ?? '',
          website: profile.website ?? '',
        })
        setGames(
          profile.games.map((item) => ({
            gameId: item.gameId,
            game: item.game,
            availableToPlay: item.availableToPlay,
            availableToRent: item.availableToRent,
            copyCount: item.copyCount,
          }))
        )
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setErrorMessage(
            error instanceof ApiError
              ? error.message
              : 'Profil herny se nepodařilo načíst. Zkuste to prosím znovu.'
          )
        }
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [venueProfileId])

  const saveProfile = async (): Promise<boolean> => {
    setErrorMessage(null)
    setSuccessMessage(null)
    setIsSaving(true)

    try {
      const { venueProfile: updated } = await api.patch<{ venueProfile: VenueProfile }>(
        `/venues/${venueProfileId}`,
        {
          name: form.name.trim(),
          description: form.description.trim() || null,
          address: form.address.trim() || null,
          city: form.city.trim() || null,
          contactEmail: form.contactEmail.trim() || null,
          phone: form.phone.trim() || null,
          website: form.website.trim() || null,
          games: games.map(({ gameId, availableToPlay, availableToRent, copyCount }) => ({
            gameId,
            availableToPlay,
            availableToRent,
            copyCount,
          })),
        }
      )
      setVenueProfile(updated)
      setSuccessMessage('Změny profilu byly uloženy.')
      return true
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Změny se nepodařilo uložit. Zkuste to prosím znovu.'
      )
      return false
    } finally {
      setIsSaving(false)
    }
  }

  const handleSave = async (event: FormEvent) => {
    event.preventDefault()
    await saveProfile()
  }

  const updateFormField = (field: keyof VenueProfileFormValues, value: string) => {
    setForm((current) => ({ ...current, [field]: value }))
  }

  const handlePublish = async () => {
    if (!(await saveProfile())) return
    setIsSaving(true)
    setErrorMessage(null)
    try {
      const { venueProfile: published } = await api.post<{ venueProfile: VenueProfile }>(
        `/venues/${venueProfileId}/publish`,
        {}
      )
      setVenueProfile(published)
      setSuccessMessage('Profil herny je zveřejněný a návštěvníci ho nyní najdou v přehledu heren.')
      window.dispatchEvent(new Event('venue-profile-published'))
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Profil se nepodařilo zveřejnit. Zkontrolujte údaje a zkuste to znovu.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return <p className="py-12 text-center text-sm text-slate-400">Načítání profilu herny…</p>
  }

  if (!venueProfile) {
    return (
      <div className="space-y-4">
        {errorMessage && <p role="alert" className="text-sm text-rose-300">{errorMessage}</p>}
        <Link to="/venues/manage" className="text-sm text-amber-400 hover:text-amber-300">
          ← Zpět na správu heren
        </Link>
      </div>
    )
  }

  const isPublished = venueProfile.status === 'PUBLISHED'
  const tabs: VenueManageTab[] = [
    { id: 'settings', label: 'Nastavení' },
    { id: 'games', label: 'Hry', badge: games.length },
    { id: 'bookings', label: 'Rezervace' },
    { id: 'team', label: 'Tým' },
    ...(isPublished
      ? [
          { id: 'loans' as const, label: 'Výpůjčky' },
          { id: 'statistics' as const, label: 'Statistiky' },
        ]
      : []),
  ]

  const currentTab: VenueManageTabId = tabs.some((tab) => tab.id === activeTab)
    ? activeTab
    : 'settings'

  const handleSelectTab = (tabId: VenueManageTabId) => {
    setActiveTab(tabId)
    setErrorMessage(null)
    setSuccessMessage(null)
  }

  const profileActionButtons = (
    <div className="flex flex-wrap gap-3 border-t border-slate-800 pt-5">
      <button
        type="submit"
        disabled={isSaving}
        className="rounded-xl border border-slate-700 bg-slate-950 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
      >
        {isSaving ? 'Ukládám…' : 'Uložit změny'}
      </button>
      {venueProfile.status === 'SETUP_REQUIRED' && (
        <button
          type="button"
          disabled={isSaving}
          onClick={() => void handlePublish()}
          className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
        >
          {isSaving ? 'Ukládám…' : 'Zveřejnit profil'}
        </button>
      )}
    </div>
  )

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6">
      <header>
        <Link to="/venues/manage" className="text-sm text-slate-400 hover:text-amber-400">
          ← Zpět na moje herny
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">{venueProfile.name}</h1>
          <span className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300">
            {isPublished ? 'Zveřejněná' : 'Čeká na doplnění'}
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-400">
          Spravujte nastavení herny, nabídku her, rezervace i tým na jednom místě.
        </p>
      </header>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
          {errorMessage}
        </p>
      )}
      {successMessage && (
        <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {successMessage}
        </p>
      )}

      <div>
        <VenueManageTabs
          tabs={tabs}
          activeTab={currentTab}
          onSelectTab={handleSelectTab}
        />

        <div
          id={`venue-tabpanel-${currentTab}`}
          role="tabpanel"
          aria-labelledby={`venue-tab-${currentTab}`}
          className="rounded-b-2xl border border-t-0 border-slate-800 bg-slate-900/90 p-5 sm:p-6"
        >
          {currentTab === 'settings' && (
            <form onSubmit={(event) => void handleSave(event)} className="space-y-6">
              <VenueProfileDetailsFields values={form} onChange={updateFormField} />
              {profileActionButtons}
            </form>
          )}

          {currentTab === 'games' && (
            <form onSubmit={(event) => void handleSave(event)} className="space-y-6">
              <VenueProfileGamesEditor games={games} onChange={setGames} />
              {profileActionButtons}
            </form>
          )}

          {currentTab === 'bookings' && (
            <VenueBookingSettingsEditor venueProfileId={venueProfileId} />
          )}

          {currentTab === 'team' && (
            <VenueTeamManager venueProfileId={venueProfileId} />
          )}

          {currentTab === 'loans' && isPublished && (
            <VenueGameLoansList venueProfileId={venueProfileId} isEmbedded />
          )}

          {currentTab === 'statistics' && isPublished && (
            <VenueStatisticsPanel venueProfileId={venueProfileId} />
          )}
        </div>
      </div>
    </main>
  )
}
