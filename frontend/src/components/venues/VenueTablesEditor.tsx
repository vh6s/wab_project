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
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editCapacity, setEditCapacity] = useState('4')
  const [isAddingTable, setIsAddingTable] = useState(false)
  const [busyTableId, setBusyTableId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const activeSeats = tables.filter((t) => t.isActive).reduce((sum, t) => sum + t.capacity, 0)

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
      setSuccessMessage(`Stůl „${table.name}“ byl přidán.`)
    } catch (error: unknown) {
      setErrorMessage(error instanceof ApiError ? error.message : 'Stůl se nepodařilo přidat.')
    } finally {
      setIsAddingTable(false)
    }
  }

  const startEdit = (table: VenueTable) => {
    setEditingId(table.id)
    setEditName(table.name)
    setEditCapacity(String(table.capacity))
    setErrorMessage(null)
    setSuccessMessage(null)
  }

  const saveEdit = async (tableId: string) => {
    setBusyTableId(tableId)
    setErrorMessage(null)
    try {
      const { table: updated } = await api.patch<{ table: VenueTable }>(
        `/venues/${venueProfileId}/tables/${tableId}`,
        { name: editName.trim(), capacity: Number(editCapacity) }
      )
      setTables((current) => current.map((item) => (item.id === updated.id ? updated : item)))
      setEditingId(null)
      setSuccessMessage('Údaje stolu byly upraveny.')
    } catch (error: unknown) {
      setErrorMessage(error instanceof ApiError ? error.message : 'Úprava stolu se nezdařila.')
    } finally {
      setBusyTableId(null)
    }
  }

  const toggleTable = async (table: VenueTable) => {
    setErrorMessage(null)
    setSuccessMessage(null)
    setBusyTableId(table.id)
    try {
      const { table: updated } = await api.patch<{ table: VenueTable }>(
        `/venues/${venueProfileId}/tables/${table.id}`,
        { isActive: !table.isActive }
      )
      setTables((current) => current.map((item) => (item.id === updated.id ? updated : item)))
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Dostupnost stolu se nepodařilo změnit.'
      )
    } finally {
      setBusyTableId(null)
    }
  }

  const deleteTable = async (table: VenueTable) => {
    setErrorMessage(null)
    setSuccessMessage(null)
    setBusyTableId(table.id)
    try {
      await api.delete(`/venues/${venueProfileId}/tables/${table.id}`)
      setTables((current) => current.filter((item) => item.id !== table.id))
      setSuccessMessage(`Stůl „${table.name}“ byl odstraněn.`)
    } catch (error: unknown) {
      setErrorMessage(error instanceof ApiError ? error.message : 'Stůl se nepodařilo odstranit.')
    } finally {
      setBusyTableId(null)
    }
  }

  return (
    <div className="space-y-4 border-t border-slate-800 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-white">Stoly k rezervaci</h3>
        <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs text-slate-300">
          Celkem {tables.filter((t) => t.isActive).length} aktivních stolů · {activeSeats} míst
        </span>
      </div>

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
              {editingId === table.id ? (
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    aria-label="Název stolu"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                  />
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={editCapacity}
                    onChange={(e) => setEditCapacity(e.target.value)}
                    aria-label="Kapacita stolu"
                    className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                  />
                  <button
                    type="button"
                    disabled={busyTableId === table.id || !editName.trim()}
                    onClick={() => void saveEdit(table.id)}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                  >
                    Uložit
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                  >
                    Zrušit
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <p className="font-medium text-white">{table.name}</p>
                    <p className="text-xs text-slate-400">
                      Kapacita {table.capacity} míst ·{' '}
                      <span className={table.isActive ? 'text-emerald-300' : 'text-slate-500'}>
                        {table.isActive ? 'Aktivní' : 'Skrytý'}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(table)}
                      className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-amber-500/50 hover:text-amber-300"
                    >
                      Upravit
                    </button>
                    <button
                      type="button"
                      disabled={busyTableId === table.id}
                      onClick={() => void toggleTable(table)}
                      className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                    >
                      {table.isActive ? 'Znepřístupnit' : 'Zpřístupnit'}
                    </button>
                    <button
                      type="button"
                      disabled={busyTableId === table.id}
                      onClick={() => void deleteTable(table)}
                      className="rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-50"
                    >
                      Smazat
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={(event) => void addTable(event)} className="flex flex-col gap-3 sm:flex-row">
        <label className="flex-1 space-y-1 text-sm text-slate-300">
          Název nového stolu
          <input
            required
            maxLength={80}
            value={tableName}
            onChange={(event) => setTableName(event.target.value)}
            placeholder="Např. Stůl u okna #3"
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
