interface ProfileDangerZoneCardProps {
  onDeleteClick: () => void
}

export function ProfileDangerZoneCard({ onDeleteClick }: ProfileDangerZoneCardProps) {
  return (
    <section
      aria-labelledby="profile-danger-zone-heading"
      className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 id="profile-danger-zone-heading" className="text-lg font-bold text-rose-200">
            Smazání hráčského profilu
          </h2>
          <p className="max-w-2xl text-sm text-slate-300">
            Smazáním účtu nenávratně odstraníte svůj profil, osobní statistiky, sbírku her,
            bazarové inzeráty, pořádané stoly i spravované herny a následně budete odhlášeni.
          </p>
        </div>

        <button
          type="button"
          onClick={onDeleteClick}
          className="shrink-0 rounded-xl border border-rose-500/50 bg-rose-500/15 px-4 py-2.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-500 hover:text-white"
        >
          Smazat celý profil
        </button>
      </div>
    </section>
  )
}
