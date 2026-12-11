import { useEffect, useState, type FormEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { VenueProfileDetailsFields, type VenueProfileFormValues } from './VenueProfileDetailsFields'
import { VenueProfileGamesEditor, type VenueGameDraft } from './VenueProfileGamesEditor'
import { VenueTeamManager } from './VenueTeamManager'
import { VenueBookingSettingsEditor } from './VenueBookingSettingsEditor'
import { VenueGameLoansList } from './VenueGameLoansList'
import { VenueStatisticsPanel } from './VenueStatisticsPanel'
import { VenueOwnerScheduleCalendar } from './VenueOwnerScheduleCalendar'
import { VenueLocationPicker } from './VenueLocationPicker'
import {
  VenueManageTabs,
  type VenueManageTab,
  type VenueManageTabId,
} from './VenueManageTabs'
import { ApiError, api } from '../../lib/api'
import type { VenueManageAccessRole, VenueManageOverview, VenueProfile } from '../../types/venue'

interface VenueProfileEditorProps {
  venueProfileId: string
}

export function VenueProfileEditor({ venueProfileId }: VenueProfileEditorProps) {
  const [overview, setOverview] = useState<VenueManageOverview | null>(null)
  const [accessRole, setAccessRole] = useState<VenueManageAccessRole>('OWNER')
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
  const [coords, setCoords] = useState<{ latitude: number | null; longitude: number | null }>({
    latitude: null,
    longitude: null,
  })
  const [games, setGames] = useState<VenueGameDraft[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    setOverview(null)
    setErrorMessage(null)
    setSuccessMessage(null)
    api
      .get<VenueManageOverview>(`/venues/${venueProfileId}/manage`)
      .then((res) => {
        if (isCancelled) return
        const p = res.venueProfile
        setOverview(res)
        setAccessRole(res.accessRole)
        setActiveTab(res.accessRole === 'OWNER' ? 'settings' : 'schedule')
        setForm({
          name: p.name,
          description: p.description ?? '',
          address: p.address ?? '',
          city: p.city ?? '',
          contactEmail: p.contactEmail ?? '',
          phone: p.phone ?? '',
          website: p.website ?? '',
        })
        setCoords({ latitude: p.latitude, longitude: p.longitude })
        setGames(
          p.games.map((g) => ({
            gameId: g.gameId,
            game: g.game,
            availableToPlay: g.availableToPlay,
            availableToRent: g.availableToRent,
            copyCount: g.copyCount,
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

  const updateFormField = (field: keyof VenueProfileFormValues, value: string) => {
    setForm((current) => ({ ...current, [field]: value }))
  }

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
          latitude: coords.latitude,
          longitude: coords.longitude,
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
      setOverview((cur) => (cur ? { ...cur, venueProfile: updated } : cur))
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

  const handlePublish = async () => {
    if (!(await saveProfile())) return
    setIsSaving(true)
    setErrorMessage(null)
    try {
      const { venueProfile: published } = await api.post<{ venueProfile: VenueProfile }>(
        `/venues/${venueProfileId}/publish`,
        {}
      )
      setOverview((cur) => (cur ? { ...cur, venueProfile: published } : cur))
      setSuccessMessage(
        'Profil herny je zveřejněný a návštěvníci ho nyní najdou v přehledu i na mapě.'
      )
      window.dispatchEvent(new Event('venue-profile-published'))
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Profil se nepodařilo zveřejnit. Zkontrolujte povinné údaje.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return <p className="py-12 text-center text-sm text-slate-400">Načítání správy herny…</p>
  }

  if (!overview) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-10">
        {errorMessage && (
          <p role="alert" className="text-sm text-rose-300">
            {errorMessage}
          </p>
        )}
        <Link to="/venues/manage" className="text-sm text-amber-400 hover:text-amber-300">
          ← Zpět na správu heren
        </Link>
      </div>
    )
  }

  const venue = overview.venueProfile
  const isOwner = accessRole === 'OWNER'
  const isPublished = venue.status === 'PUBLISHED'

  const tabs: VenueManageTab[] = [
    ...(isOwner ? [{ id: 'settings' as const, label: 'Nastavení' }] : []),
    { id: 'schedule', label: 'Rozvrh', badge: overview.counts.upcomingReservations },
    ...(isOwner ? [{ id: 'games' as const, label: 'Hry', badge: games.length }] : []),
    ...(isOwner ? [{ id: 'bookings' as const, label: 'Stoly & doba' }] : []),
    ...(isOwner ? [{ id: 'team' as const, label: 'Tým' }] : []),
    ...(isPublished
      ? [{ id: 'loans' as const, label: 'Výpůjčky', badge: overview.counts.activeLoans }]
      : []),
    ...(isOwner && isPublished ? [{ id: 'statistics' as const, label: 'Statistiky' }] : []),
  ]

  const currentTab: VenueManageTabId = tabs.some((tab) => tab.id === activeTab)
    ? activeTab
    : (tabs[0]?.id ?? 'schedule')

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
      {venue.status === 'SETUP_REQUIRED' && (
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
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8 sm:px-6">
      <header>
        <Link to="/venues/manage" className="text-sm text-slate-400 hover:text-amber-400">
          ← Zpět na moje herny
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">{venue.name}</h1>
          <span className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300">
            {isPublished ? 'Zveřejněná' : 'Čeká na doplnění'}
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-400">
          Spravujte nastavení herny, rozvrh, nabídku her, rezervace i tým na jednom místě.
        </p>
      </header>

      <section aria-label="Rychlý přehled herny" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
          <p className="text-xs text-slate-400">Aktivní stoly</p>
          <p className="mt-1 text-xl font-extrabold text-white">
            {overview.counts.activeTables}{' '}
            <span className="text-xs font-normal text-slate-400">
              ({overview.counts.totalSeats} míst)
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
          <p className="text-xs text-slate-400">Nadcházející rezervace</p>
          <p className="mt-1 text-xl font-extrabold text-amber-300">
            {overview.counts.upcomingReservations}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
          <p className="text-xs text-slate-400">Vypůjčené hry</p>
          <p className="mt-1 text-xl font-extrabold text-white">{overview.counts.activeLoans}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
          <p className="text-xs text-slate-400">Po termínu vrácení</p>
          <p
            className={`mt-1 text-xl font-extrabold ${
              overview.counts.overdueLoans > 0 ? 'text-rose-400' : 'text-emerald-300'
            }`}
          >
            {overview.counts.overdueLoans}
          </p>
        </div>
      </section>

      {isOwner && venue.status === 'SETUP_REQUIRED' && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-100">
          <div>
            <p className="font-bold text-amber-300">Hernu ještě zbývá zveřejnit</p>
            <p className="mt-0.5 text-xs text-slate-300">
              Vyplňte město, adresu a přidejte alespoň jednu hru v nabídce. Pak klikněte na
              Zveřejnit profil.
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handlePublish()}
            className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            {isSaving ? 'Ukládám…' : 'Uložit a zveřejnit profil'}
          </button>
        </section>
      )}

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
          {currentTab === 'settings' && isOwner && (
            <form onSubmit={(event) => void handleSave(event)} className="space-y-6">
              <VenueProfileDetailsFields values={form} onChange={updateFormField} />
              <VenueLocationPicker
                address={form.address}
                city={form.city}
                latitude={coords.latitude}
                longitude={coords.longitude}
                onChange={setCoords}
                onLocationResolved={(location) => {
                  setForm((current) => ({
                    ...current,
                    city: location.city ?? current.city,
                    address: location.address ?? current.address,
                  }))
                }}
              />
              {profileActionButtons}
            </form>
          )}

          {currentTab === 'schedule' && (
            <VenueOwnerScheduleCalendar
              venueProfileId={venueProfileId}
              timeZone={venue.timeZone}
              isPublished={isPublished}
            />
          )}

          {currentTab === 'games' && isOwner && (
            <form onSubmit={(event) => void handleSave(event)} className="space-y-6">
              <VenueProfileGamesEditor games={games} onChange={setGames} />
              {profileActionButtons}
            </form>
          )}

          {currentTab === 'bookings' && isOwner && (
            <VenueBookingSettingsEditor venueProfileId={venueProfileId} />
          )}

          {currentTab === 'team' && isOwner && (
            <VenueTeamManager venueProfileId={venueProfileId} />
          )}

          {currentTab === 'loans' && isPublished && (
            <VenueGameLoansList venueProfileId={venueProfileId} />
          )}

          {currentTab === 'statistics' && isOwner && isPublished && (
            <VenueStatisticsPanel venueProfileId={venueProfileId} />
          )}
        </div>
      </div>
    </main>
  )
}
