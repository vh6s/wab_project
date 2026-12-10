import { useState, type FormEvent } from 'react'
import { ApiError, api } from '../../lib/api'
import type { VenueTable } from '../../types/venue'

interface VenueTablesEditorProps {
  venueProfileId: string
  initialTables: VenueTable[]
}

export function VenueTablesEditor({ venueProfileId, initialTables }: VenueTablesEditorProps) {
  const [tables, setTables] = useState(initialTables)
  const [tableName, setTableName] = useState('')
  const [capacity, setCapacity] = useState('4')
  const [isAddingTable, setIsAddingTable] = useState(false)
  const [updatingTableId, setUpdatingTableId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const addTable = async (event: FormEvent) => {
    event.preventDefault()
    setErrorMessage(null)
    setSuccessMessage(null)
    setIsAddingTable(true)
    try {
      const { table } = await api.post<{ table: VenueTable }>(`/venues/${venueProfileId}/tables`, {
        name: tableName.trim(),
        capacity: Number(capacity),
      })
      setTables((current) => [...current, table])
      setTableName('')
      setSuccessMessage('Stůl byl přidán.')
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Stůl se nepodařilo přidat. Zkuste to prosím znovu.'
      )
    } finally {
      setIsAddingTable(false)
    }
  }

  const toggleTable = async (table: VenueTable) => {
    setErrorMessage(null)
    setSuccessMessage(null)
    setUpdatingTableId(table.id)
    try {
      const { table: updated } = await api.patch<{ table: VenueTable }>(
        `/venues/${venueProfileId}/tables/${table.id}`,
        { isActive: !table.isActive }
      )
      setTables((current) => current.map((item) => (item.id === updated.id ? updated : item)))
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Dostupnost stolu se nepodařilo změnit. Zkuste to prosím znovu.'
      )
    } finally {
      setUpdatingTableId(null)
    }
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-200">Stoly</h3>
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
      {tables.length === 0 ? (
        <p className="text-sm text-slate-400">Zatím jste nepřidali žádné stoly.</p>
      ) : (
        <ul className="divide-y divide-slate-800">
          {tables.map((table) => (
            <li key={table.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium text-white">{table.name}</p>
                <p className="text-sm text-slate-400">
                  Kapacita {table.capacity} · {table.isActive ? 'Dostupný' : 'Nedostupný'}
                </p>
              </div>
              <button
                type="button"
                disabled={updatingTableId === table.id}
                onClick={() => void toggleTable(table)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
              >
                {updatingTableId === table.id
                  ? 'Ukládám…'
                  : table.isActive
                    ? 'Znepřístupnit'
                    : 'Zpřístupnit'}
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(event) => void addTable(event)} className="flex flex-col gap-3 sm:flex-row">
        <label className="flex-1 space-y-1 text-sm text-slate-300">
          Název stolu
          <input
            required
            maxLength={80}
            value={tableName}
            onChange={(event) => setTableName(event.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
          />
        </label>
        <label className="w-full space-y-1 text-sm text-slate-300 sm:w-32">
          Počet míst
          <input
            type="number"
            min={1}
            max={100}
            required
            value={capacity}
            onChange={(event) => setCapacity(event.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
          />
        </label>
        <button
          type="submit"
          disabled={isAddingTable || !tableName.trim()}
          className="self-end rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
        >
          {isAddingTable ? 'Přidávám…' : 'Přidat stůl'}
        </button>
      </form>
    </div>
  )
}
