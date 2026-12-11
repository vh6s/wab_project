import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ApiError, api } from '../lib/api'
import {
  getLocalDateString,
  hmToMinutes,
  zonedDateTimeToIso,
} from '../lib/venue-calendar'
import type { VenueDailyScheduleResponse, VenueReservation } from '../types/venue'

export function useVenueOwnerSchedule(venueProfileId: string, timeZone: string) {
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateString(timeZone))
  const [schedule, setSchedule] = useState<VenueDailyScheduleResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [selectedReservation, setSelectedReservation] = useState<VenueReservation | null>(null)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const [walkInTableId, setWalkInTableId] = useState('')
  const [walkInTime, setWalkInTime] = useState('16:00')
  const [walkInDuration, setWalkInDuration] = useState(120)
  const [walkInPartySize, setWalkInPartySize] = useState(2)
  const [walkInNote, setWalkInNote] = useState('')
  const [isCreatingWalkIn, setIsCreatingWalkIn] = useState(false)

  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    setErrorMessage(null)
    api
      .get<VenueDailyScheduleResponse>(`/venues/${venueProfileId}/schedule`, { date: selectedDate })
      .then((res) => {
        if (isCancelled) return
        setSchedule(res)
        if (!walkInTableId && res.tables.length > 0) {
          const active = res.tables.find((t) => t.isActive) ?? res.tables[0]
          if (active) {
            setWalkInTableId(active.id)
            setWalkInPartySize((prev) => Math.min(prev, active.capacity))
          }
        }
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setErrorMessage(
            error instanceof ApiError ? error.message : 'Harmonogram se nepodařilo načíst.'
          )
        }
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false)
      })
    return () => {
      isCancelled = true
    }
  }, [venueProfileId, selectedDate, refreshTick])

  const dayHours = useMemo(() => {
    if (!schedule) return null
    const weekday = new Date(`${selectedDate}T12:00:00.000Z`).getUTCDay()
    return schedule.openingHours.find((h) => h.weekday === weekday) ?? null
  }, [schedule, selectedDate])

  const timelineSlots = useMemo(() => {
    const startMin =
      dayHours && !dayHours.isClosed && dayHours.openTime ? hmToMinutes(dayHours.openTime) : 10 * 60
    const endMin =
      dayHours && !dayHours.isClosed && dayHours.closeTime ? hmToMinutes(dayHours.closeTime) : 22 * 60
    const slots: number[] = []
    for (let m = startMin; m < endMin; m += 30) slots.push(m)
    return slots
  }, [dayHours])

  const handleSelectTable = useCallback(
    (tableId: string) => {
      setWalkInTableId(tableId)
      const table = schedule?.tables.find((t) => t.id === tableId)
      if (table) {
        setWalkInPartySize((prev) => Math.max(1, Math.min(prev, table.capacity)))
      }
    },
    [schedule]
  )

  const handleCancelReservation = useCallback(
    async (reservationId: string) => {
      setCancellingId(reservationId)
      setErrorMessage(null)
      try {
        await api.delete(`/venues/${venueProfileId}/reservations/${reservationId}`)
        setSelectedReservation(null)
        setRefreshTick((t) => t + 1)
      } catch (error: unknown) {
        setErrorMessage(error instanceof ApiError ? error.message : 'Rezervaci se nepodařilo zrušit.')
      } finally {
        setCancellingId(null)
      }
    },
    [venueProfileId]
  )

  const handleCreateWalkIn = useCallback(
    async (event: FormEvent) => {
      event.preventDefault()
      if (!walkInTableId) return
      setIsCreatingWalkIn(true)
      setErrorMessage(null)
      try {
        const startAt = zonedDateTimeToIso(selectedDate, walkInTime, timeZone)
        await api.post(`/venues/${venueProfileId}/reservations`, {
          tableId: walkInTableId,
          startAt,
          durationMinutes: walkInDuration,
          partySize: walkInPartySize,
          note: walkInNote.trim() || null,
        })
        setWalkInNote('')
        setRefreshTick((t) => t + 1)
      } catch (error: unknown) {
        setErrorMessage(error instanceof ApiError ? error.message : 'Rezervaci se nepodařilo uložit.')
      } finally {
        setIsCreatingWalkIn(false)
      }
    },
    [walkInTableId, selectedDate, walkInTime, timeZone, venueProfileId, walkInDuration, walkInPartySize, walkInNote]
  )

  return {
    selectedDate,
    setSelectedDate,
    schedule,
    dayHours,
    timelineSlots,
    isLoading,
    errorMessage,
    selectedReservation,
    setSelectedReservation,
    cancellingId,
    refreshTick,
    refresh: () => setRefreshTick((t) => t + 1),
    walkInTableId,
    handleSelectTable,
    walkInTime,
    setWalkInTime,
    walkInDuration,
    setWalkInDuration,
    walkInPartySize,
    setWalkInPartySize,
    walkInNote,
    setWalkInNote,
    isCreatingWalkIn,
    handleCancelReservation,
    handleCreateWalkIn,
  }
}
