import { useEffect, useId, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { api } from '../../lib/api'
import type { GameGroup, MyGroupsResponse } from '../../types/api'
import { LockIcon, UsersIcon } from '../icons'

interface GroupEventVisibilityPickerProps {
  groupId: string
  onGroupIdChange: (groupId: string) => void
  isPublic: boolean
  onIsPublicChange: (isPublic: boolean) => void
  entityLabel: 'stůl' | 'turnaj'
}

export function GroupEventVisibilityPicker({
  groupId,
  onGroupIdChange,
  isPublic,
  onIsPublicChange,
  entityLabel,
}: GroupEventVisibilityPickerProps) {
  const selectId = useId()
  const radioName = useId()
  const [myGroups, setMyGroups] = useState<GameGroup[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    api
      .get<MyGroupsResponse>('/groups/my')
      .then((response) => {
        if (!isCancelled) {
          setMyGroups(response.groups.map((membership) => membership.group))
        }
      })
      .catch(() => {
        if (!isCancelled) setMyGroups([])
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })
    return () => {
      isCancelled = true
    }
  }, [])

  const selectedGroup = myGroups.find((group) => group.id === groupId) ?? null

  useEffect(() => {
    if (selectedGroup?.visibility === 'PRIVATE' && isPublic) {
      onIsPublicChange(false)
    }
  }, [selectedGroup, isPublic, onIsPublicChange])

  if (!isLoading && myGroups.length === 0) {
    return null
  }

  return (
    <fieldset className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
      <legend className="flex items-center gap-1.5 px-1 text-sm font-semibold text-slate-200">
        <UsersIcon aria-hidden="true" className="h-4 w-4 text-amber-400" />
        <span>Herní skupina (volitelné)</span>
      </legend>

      <div>
        <label htmlFor={selectId} className="sr-only">
          Přiřadit k herní skupině
        </label>
        <select
          id={selectId}
          value={groupId}
          disabled={isLoading}
          onChange={(event) => {
            const nextId = event.target.value
            onGroupIdChange(nextId)
            const nextGroup = myGroups.find((g) => g.id === nextId)
            if (nextGroup?.visibility === 'PRIVATE') {
              onIsPublicChange(false)
            } else {
              onIsPublicChange(true)
            }
          }}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none disabled:opacity-60"
        >
          <option value="">
            {isLoading ? 'Načítám vaše skupiny…' : 'Nepřiřazovat ke skupině (samostatný)'}
          </option>
          {myGroups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name} {group.visibility === 'PRIVATE' ? '(Soukromá skupina)' : '(Veřejná skupina)'}
            </option>
          ))}
        </select>
      </div>

      {selectedGroup && (
        <div className="space-y-2.5 pt-1">
          {selectedGroup.visibility === 'PRIVATE' ? (
            <p className="flex items-start gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2.5 text-xs text-slate-300">
              <LockIcon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Skupina <strong className="text-white">{selectedGroup.name}</strong> je soukromá — tento{' '}
                {entityLabel} bude viditelný a přístupný pouze jejím členům.
              </span>
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${
                  isPublic
                    ? 'border-amber-500 bg-amber-500/15 text-amber-100'
                    : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                <input
                  type="radio"
                  name={radioName}
                  checked={isPublic}
                  onChange={() => onIsPublicChange(true)}
                  className="mt-0.5 h-4 w-4 accent-amber-500"
                />
                <span>
                  <strong className="block text-sm font-semibold">Otevřený všem</strong>
                  Zobrazí se i ve veřejném přehledu s odznakem skupiny.
                </span>
              </label>
              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${
                  !isPublic
                    ? 'border-amber-500 bg-amber-500/15 text-amber-100'
                    : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                <input
                  type="radio"
                  name={radioName}
                  checked={!isPublic}
                  onChange={() => onIsPublicChange(false)}
                  className="mt-0.5 h-4 w-4 accent-amber-500"
                />
                <span>
                  <strong className="block text-sm font-semibold">Pouze pro členy skupiny</strong>
                  Skryto z veřejného přehledu, připojit se mohou jen členové.
                </span>
              </label>
            </div>
          )}

          <p className="text-xs text-slate-400">
            Po vytvoření se ve skupinovém chatu{' '}
            <Link
              to="/community/$groupId"
              params={{ groupId: selectedGroup.id }}
              className="font-semibold text-amber-400 hover:underline"
            >
              {selectedGroup.name}
            </Link>{' '}
            automaticky zobrazí oznámení a členové dostanou upozornění.
          </p>
        </div>
      )}
    </fieldset>
  )
}
