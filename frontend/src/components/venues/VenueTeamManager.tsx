import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, api } from '../../lib/api'
import type { VenueEmployee } from '../../types/venue'

interface VenueTeamManagerProps {
  venueProfileId: string
}

export function VenueTeamManager({ venueProfileId }: VenueTeamManagerProps) {
  const [employees, setEmployees] = useState<VenueEmployee[]>([])
  const [email, setEmail] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [removingUserId, setRemovingUserId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    let isCancelled = false
    api
      .get<{ employees: VenueEmployee[] }>(`/venues/${venueProfileId}/employees`)
      .then(({ employees: venueEmployees }) => {
        if (!isCancelled) setEmployees(venueEmployees)
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setErrorMessage(
            error instanceof ApiError
              ? error.message
              : 'Členy týmu se nepodařilo načíst. Zkuste to prosím znovu.'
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

  const handleInvite = async (event: FormEvent) => {
    event.preventDefault()
    setErrorMessage(null)
    setSuccessMessage(null)
    setIsSaving(true)
    try {
      const { employee } = await api.post<{ employee: VenueEmployee }>(
        `/venues/${venueProfileId}/employees/invitations`,
        { email: email.trim() }
      )
      setEmployees((current) => [...current, employee])
      setEmail('')
      setSuccessMessage('Pozvánka byla odeslána. Uživatel ji uvidí ve správě svých heren.')
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Pozvánku se nepodařilo odeslat. Zkuste to prosím znovu.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleRemove = async (userId: string) => {
    setErrorMessage(null)
    setSuccessMessage(null)
    setRemovingUserId(userId)
    try {
      await api.delete(`/venues/${venueProfileId}/employees/${userId}`)
      setEmployees((current) => current.filter((employee) => employee.user.id !== userId))
      setSuccessMessage('Člen týmu nebo čekající pozvánka byli odebráni.')
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Člena týmu se nepodařilo odebrat. Zkuste to prosím znovu.'
      )
    } finally {
      setRemovingUserId(null)
    }
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <header>
        <h2 className="text-xl font-bold text-white">Tým herny</h2>
        <p className="mt-1 text-sm text-slate-400">
          Pozvěte uživatele s existujícím účtem. Po přijetí uvidí, že patří do týmu této herny.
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

      <form onSubmit={(event) => void handleInvite(event)} className="flex flex-col gap-3 sm:flex-row">
        <label className="flex-1 space-y-1 text-sm font-medium text-slate-300">
          E-mail uživatele
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-amber-400"
          />
        </label>
        <button
          type="submit"
          disabled={isSaving || !email.trim()}
          className="self-end rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
        >
          {isSaving ? 'Odesílám…' : 'Pozvat do týmu'}
        </button>
      </form>

      <div>
        <h3 className="text-sm font-semibold text-slate-200">Členové a pozvánky</h3>
        {isLoading ? (
          <p className="mt-3 text-sm text-slate-400">Načítání členů týmu…</p>
        ) : employees.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">Zatím tu nejsou žádní členové ani pozvánky.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-800">
            {employees.map((employee) => (
              <li key={employee.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium text-white">{employee.user.username}</p>
                  <p className="text-sm text-slate-400">{employee.user.email}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {employee.status === 'ACTIVE' ? 'Aktivní člen' : 'Čeká na přijetí pozvánky'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={removingUserId === employee.user.id}
                  onClick={() => void handleRemove(employee.user.id)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-50"
                >
                  {removingUserId === employee.user.id
                    ? 'Odebírám…'
                    : employee.status === 'ACTIVE'
                      ? 'Odebrat'
                      : 'Zrušit pozvánku'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
