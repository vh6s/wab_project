import { createFileRoute } from '@tanstack/react-router'
import { UserIcon } from '../components/icons'
import { ProfileActivityAndRivals } from '../components/profile/ProfileActivityAndRivals'
import { ProfileBazaarListingsCard } from '../components/profile/ProfileBazaarListingsCard'
import { ProfileCollectionShowcase } from '../components/profile/ProfileCollectionShowcase'
import { ProfileDangerZoneCard } from '../components/profile/ProfileDangerZoneCard'
import { ProfileDeleteModal } from '../components/profile/ProfileDeleteModal'
import { ProfileEditModal } from '../components/profile/ProfileEditModal'
import { ProfileGroupsCard } from '../components/profile/ProfileGroupsCard'
import { ProfileHeroCard } from '../components/profile/ProfileHeroCard'
import { ProfileMostPlayedGames } from '../components/profile/ProfileMostPlayedGames'
import { ProfileTournamentStatsCard } from '../components/profile/ProfileTournamentStatsCard'
import { ProfileVenueActivityCard } from '../components/profile/ProfileVenueActivityCard'
import { useAuth } from '../context/AuthContext'
import { usePlayerProfile } from '../hooks/usePlayerProfile'

export const Route = createFileRoute('/profile')({
  component: PlayerProfilePage,
})

function PlayerProfilePage() {
  const { isAuthenticated, login } = useAuth()
  const {
    profile,
    isLoading,
    error,
    isEditOpen,
    isSaving,
    saveError,
    isDeleteOpen,
    isDeleting,
    deleteError,
    reloadProfile,
    openEditModal,
    closeEditModal,
    saveProfile,
    openDeleteModal,
    closeDeleteModal,
    deleteProfile,
  } = usePlayerProfile()

  if (isLoading) {
    return (
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-56 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60 lg:col-span-7" />
          <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60 lg:col-span-5" />
        </div>
      </main>
    )
  }

  if (!isAuthenticated) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12 text-center">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">
            <UserIcon className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-white">Hráčský profil</h1>
          <p className="mt-2 text-sm text-slate-400">
            Přihlaste se ke svému účtu a zobrazte si přehled nejhranějších her, statistiky výher,
            turnajové úspěchy i osobní sbírku.
          </p>
          <button
            type="button"
            onClick={() => void login(`${window.location.origin}/profile`)}
            className="mt-6 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
          >
            Přihlásit se
          </button>
        </div>
      </main>
    )
  }

  if (error || !profile) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12 text-center">
        <div role="alert" className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8">
          <p className="text-sm text-rose-200">
            {error ?? 'Hráčský profil se nepodařilo načíst. Zkuste to prosím znovu.'}
          </p>
          <button
            type="button"
            onClick={() => void reloadProfile()}
            className="mt-4 rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700"
          >
            Zkusit znovu
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <ProfileHeroCard
        player={profile.player}
        stats={profile.overallStats}
        championships={profile.tournamentStats.championships}
        onEdit={openEditModal}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ProfileMostPlayedGames games={profile.mostPlayedGames} />
        </div>
        <div className="lg:col-span-5">
          <ProfileTournamentStatsCard tournamentStats={profile.tournamentStats} />
        </div>
      </div>

      <ProfileActivityAndRivals
        recentMatches={profile.recentMatches}
        frequentPlayers={profile.frequentPlayers}
      />

      <ProfileGroupsCard groups={profile.groups ?? []} />

      <ProfileVenueActivityCard
        reservations={profile.upcomingReservations ?? []}
        loans={profile.activeLoans ?? []}
      />

      <ProfileBazaarListingsCard listings={profile.activeListings ?? []} />

      <ProfileCollectionShowcase collection={profile.collection} />

      <ProfileDangerZoneCard onDeleteClick={openDeleteModal} />

      <ProfileEditModal
        isOpen={isEditOpen}
        player={profile.player}
        isSaving={isSaving}
        errorMessage={saveError}
        onClose={closeEditModal}
        onSubmit={(payload) => void saveProfile(payload)}
      />

      <ProfileDeleteModal
        isOpen={isDeleteOpen}
        username={profile.player.username}
        isDeleting={isDeleting}
        errorMessage={deleteError}
        onClose={closeDeleteModal}
        onConfirm={() => void deleteProfile()}
      />
    </main>
  )
}
