import { useCallback, useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { LockIcon, PlusCircleIcon, SearchIcon, UsersIcon } from '../components/icons'
import { GroupCreateModal } from '../components/groups/GroupCreateModal'
import { GroupDetailModal } from '../components/groups/GroupDetailModal'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../lib/api'
import type { GameGroup, GroupsListResponse } from '../types/api'

export const Route = createFileRoute('/community')({ component: CommunityPage })

const PAGE_SIZE = 12

function CommunityPage() {
  const { isAuthenticated } = useAuth()
  const [groups, setGroups] = useState<GameGroup[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [selectedGroup, setSelectedGroup] = useState<GameGroup | null>(null)
  const [createSuccess, setCreateSuccess] = useState(false)
  const [groupDeletedNotice, setGroupDeletedNotice] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchGroups = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const response = await api.get<GroupsListResponse>('/groups', {
        search: search.trim() || undefined,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      })
      setGroups(response.groups)
      setTotal(response.pagination.total)
    } catch (err: unknown) {
      setGroups([])
      setTotal(0)
      setError(
        err instanceof ApiError
          ? err.message
          : 'Nepodařilo se načíst herní skupiny. Zkontrolujte prosím připojení k síti.'
      )
    } finally {
      setLoading(false)
    }
  }, [page, refreshKey, search])

  useEffect(() => {
    const timer = setTimeout(fetchGroups, 200)
    return () => clearTimeout(timer)
  }, [fetchGroups])

  const handleGroupCreated = () => {
    setIsCreateModalOpen(false)
    setCreateSuccess(true)
    setSearch('')
    setPage(1)
    setRefreshKey((current) => current + 1)
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="border-b border-slate-800 pb-6 space-y-1">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Herní skupiny a kluby</h1>
        <p className="text-sm text-slate-300 mt-1">
          Najděte hráče se stejnými zájmy a objevujte herní skupiny.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-sm text-slate-300">
          <UsersIcon className="h-4 w-4 text-amber-400" />
          <span>Počet skupin: {total.toLocaleString('cs-CZ')}</span>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-80">
            <label htmlFor="groups-search" className="sr-only">
              Hledat herní skupinu
            </label>
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="groups-search"
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Hledat skupinu..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-400 focus:border-amber-500 focus:outline-none"
            />
          </div>

          {isAuthenticated && (
            <div>
              <button
                type="button"
                onClick={() => {
                  setCreateSuccess(false)
                  setGroupDeletedNotice(false)
                  setIsCreateModalOpen(true)
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
              >
                <PlusCircleIcon aria-hidden="true" className="h-4 w-4" />
                Vytvořit skupinu
              </button>
            </div>
          )}
        </div>
      </div>

      {createSuccess && (
        <p
          role="status"
          className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm font-medium text-emerald-200"
        >
          Skupina byla úspěšně vytvořena.
        </p>
      )}

      {groupDeletedNotice && (
        <p
          role="status"
          className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm font-medium text-amber-200"
        >
          Skupinu jste opustili a protože v ní nezůstali žádní členové, byla smazána.
        </p>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-5 text-rose-200 space-y-3">
          <p className="text-sm font-semibold">{error}</p>
          <button
            type="button"
            onClick={fetchGroups}
            className="rounded-lg bg-rose-500/20 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500/30 transition-colors"
          >
            Zkusit znovu
          </button>
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div key={item} className="h-52 rounded-2xl border border-slate-800 bg-slate-900 animate-pulse" />
          ))}
        </div>
      )}

      {!loading && !error && groups.length === 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center space-y-3">
          <UsersIcon className="mx-auto h-10 w-10 text-slate-500" />
          <h2 className="text-lg font-bold text-white">Žádná skupina nebyla nalezena</h2>
          <p className="text-sm text-slate-300 max-w-md mx-auto">
            {search
              ? 'Zadanému vyhledávání neodpovídá žádná skupina.'
              : 'Herní skupiny zde zatím nejsou.'}
          </p>
        </div>
      )}

      {!loading && !error && groups.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {groups.map((group) => (
              <article
                key={group.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900 p-6 hover:border-amber-500/60 transition-colors"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
                        group.visibility === 'PRIVATE'
                          ? 'bg-slate-700/70 text-slate-200'
                          : 'bg-amber-500/15 text-amber-400'
                      }`}
                    >
                      {group.visibility === 'PRIVATE' && (
                        <LockIcon aria-hidden="true" className="h-3.5 w-3.5" />
                      )}
                      {group.visibility === 'PRIVATE' ? 'Soukromá skupina' : 'Veřejná skupina'}
                    </span>
                    <span className="text-xs text-slate-400">
                      {group._count.members} {group._count.members === 1 ? 'člen' : 'členů'}
                    </span>
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-white">{group.name}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300 line-clamp-3">
                      {group.description || 'Tato skupina zatím nemá žádný popis.'}
                    </p>
                  </div>
                </div>

                <div className="mt-6 border-t border-slate-800 pt-4 text-xs text-slate-400">
                  Založil/a <span className="font-semibold text-slate-200">{group.owner.username}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedGroup(group)}
                  aria-label={`Zobrazit detail skupiny ${group.name}`}
                  className="mt-4 rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
                >
                  Zobrazit detail
                </button>
              </article>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Předchozí
              </button>
              <span className="text-sm text-slate-400">
                Strana {page} z {totalPages}
              </span>
              <button
                type="button"
                disabled={page === totalPages}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Další
              </button>
            </div>
          )}
        </>
      )}

      {isCreateModalOpen && (
        <GroupCreateModal
          onClose={() => setIsCreateModalOpen(false)}
          onCreated={handleGroupCreated}
        />
      )}

      {selectedGroup && (
        <GroupDetailModal
          group={selectedGroup}
          onClose={() => setSelectedGroup(null)}
          onJoined={() => {
            setGroupDeletedNotice(false)
            setRefreshKey((current) => current + 1)
          }}
          onLeft={(groupDeleted) => {
            setCreateSuccess(false)
            setGroupDeletedNotice(groupDeleted)
            setRefreshKey((current) => current + 1)
          }}
        />
      )}
    </div>
  )
}
