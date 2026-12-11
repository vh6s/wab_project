import { useEffect, useState, type FormEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { VenueProfileDetailsFields, type VenueProfileFormValues } from './VenueProfileDetailsFields'
import { VenueProfileGamesEditor, type VenueGameDraft } from './VenueProfileGamesEditor'
import { VenueTeamManager } from './VenueTeamManager'
import { VenueBookingSettingsEditor } from './VenueBookingSettingsEditor'
import { VenueGameLoansList } from './VenueGameLoansList'
import { VenueStatisticsPanel } from './VenueStatisticsPanel'
import { ApiError, api } from '../../lib/api'
import type { VenueManageAccessRole, VenueManageOverview, VenueProfile } from '../../types/venue'

type EditorTab = 'schedule' | 'tables' | 'profile' | 'games' | 'team'

export function VenueProfileEditor({ venueProfileId }: VenueProfileEditorProps) {
  const [venueProfile, setVenueProfile] = useState<VenueProfile | null>(null)
  const [form, setForm] = useState<VenueProfileFormValues>({
    name: '', description: '', address: '', city: '', contactEmail: '', phone: '', website: '',
  })
  const [coords, setCoords] = useState<{ latitude: number | null; longitude: number | null }>({
    latitude: null, longitude: null,
  })
  const [games, setGames] = useState<VenueGameDraft[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    setVenueProfile(null)
    setErrorMessage(null)
    api
      .get<VenueManageOverview>(`/venues/${venueProfileId}/manage`)
      .then((res) => {
        if (isCancelled) return
        const p = res.venueProfile
        setOverview(res)
        setAccessRole(res.accessRole)
        setActiveTab(p.status === 'SETUP_REQUIRED' && res.accessRole === 'OWNER' ? 'profile' : 'schedule')
        setForm({
          name: p.name, description: p.description ?? '', address: p.address ?? '',
          city: p.city ?? '', contactEmail: p.contactEmail ?? '', phone: p.phone ?? '', website: p.website ?? '',
        })
        setCoords({ latitude: p.latitude, longitude: p.longitude })
        setGames(p.games.map((g) => ({
          gameId: g.gameId, game: g.game, availableToPlay: g.availableToPlay,
          availableToRent: g.availableToRent, copyCount: g.copyCount,
        })))
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setErrorMessage(
            error instanceof ApiError ? error.message : 'Profil herny se nepodařilo načíst. Zkuste to prosím znovu.'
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
          latitude: coords.latitude,
          longitude: coords.longitude,
          contactEmail: form.contactEmail.trim() || null,
          phone: form.phone.trim() || null,
          website: form.website.trim() || null,
          games: games.map(({ gameId, availableToPlay, availableToRent, copyCount }) => ({
            gameId, availableToPlay, availableToRent, copyCount,
          })),
        }
      )
      setOverview((cur) => (cur ? { ...cur, venueProfile: updated } : cur))
      setSuccessMessage('Změny profilu byly uloženy.')
      return true
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Změny se nepodařilo uložit. Zkuste to prosím znovu.'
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
      const { venueProfile: published } = await api.post<{ venueProfile: VenueProfile }>(`/venues/${venueProfileId}/publish`, {})
      setOverview((cur) => (cur ? { ...cur, venueProfile: published } : cur))
      setSuccessMessage('Profil herny je zveřejněný a návštěvníci ho nyní najdou v přehledu i na mapě.')
      window.dispatchEvent(new Event('venue-profile-published'))
    } catch (error: unknown) {
      setErrorMessage(error instanceof ApiError ? error.message : 'Profil se nepodařilo zveřejnit. Zkontrolujte povinné údaje.')
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) return <p className="py-12 text-center text-sm text-slate-400">Načítání správy herny…</p>
  if (!overview) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 space-y-4">
        {errorMessage && <p role="alert" className="text-sm text-rose-300">{errorMessage}</p>}
        <Link to="/venues/manage" className="text-sm text-amber-400 hover:text-amber-300">← Zpět na správu heren</Link>
      </div>
    )
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <header>
        <Link to="/venues/manage" className="text-sm text-slate-400 hover:text-amber-400">
          ← Zpět na moje herny
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">{venueProfile.name}</h1>
          <span className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300">
            {venueProfile.status === 'PUBLISHED' ? 'Zveřejněná' : 'Čeká na doplnění'}
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-400">
          Doplňte údaje a nabídku her. Po zveřejnění se profil zobrazí návštěvníkům.
        </p>
      </header>

      <section aria-label="Rychlý přehled herny" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
          <p className="text-xs text-slate-400">Aktivní stoly</p>
          <p className="mt-1 text-xl font-extrabold text-white">{overview.counts.activeTables} <span className="text-xs font-normal text-slate-400">({overview.counts.totalSeats} míst)</span></p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
          <p className="text-xs text-slate-400">Nadcházející rezervace</p>
          <p className="mt-1 text-xl font-extrabold text-amber-300">{overview.counts.upcomingReservations}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
          <p className="text-xs text-slate-400">Vypůjčené hry</p>
          <p className="mt-1 text-xl font-extrabold text-white">{overview.counts.activeLoans}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
          <p className="text-xs text-slate-400">Po termínu vrácení</p>
          <p className={`mt-1 text-xl font-extrabold ${overview.counts.overdueLoans > 0 ? 'text-rose-400' : 'text-emerald-300'}`}>{overview.counts.overdueLoans}</p>
        </div>
      </section>

      {isOwner && venue.status === 'SETUP_REQUIRED' && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-100">
          <div>
            <p className="font-bold text-amber-300">Hernu ještě zbývá zveřejnit</p>
            <p className="mt-0.5 text-xs text-slate-300">Vyplňte město, adresu a přidejte alespoň jednu hru v nabídce. Pak klikněte na Zveřejnit profil.</p>
          </div>
          <button type="button" disabled={isSaving} onClick={() => void handlePublish()} className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50">
            {isSaving ? 'Ukládám…' : 'Uložit a zveřejnit profil'}
          </button>
        </section>
      )}
      {successMessage && (
        <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {successMessage}
        </p>
      )}

      {venueProfile.status === 'PUBLISHED' && (
        <VenueStatisticsPanel venueProfileId={venueProfileId} />
      )}

      <form onSubmit={(event) => void handleSave(event)} className="space-y-6">
        <VenueProfileDetailsFields values={form} onChange={updateFormField} />
        <VenueProfileGamesEditor games={games} onChange={setGames} />

        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={isSaving} className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50">
            {isSaving ? 'Ukládám…' : 'Uložit změny'}
          </button>
          {venueProfile.status === 'SETUP_REQUIRED' && (
            <button type="button" disabled={isSaving} onClick={() => void handlePublish()} className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50">
              {isSaving ? 'Ukládám…' : 'Zveřejnit profil'}
            </button>
          )}
        </div>
      </form>

      <VenueTeamManager venueProfileId={venueProfileId} />
      <VenueBookingSettingsEditor venueProfileId={venueProfileId} />
      {venueProfile.status === 'PUBLISHED' && (
        <VenueGameLoansList venueProfileId={venueProfileId} />
      )}
    </main>
  )
}
