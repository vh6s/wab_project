import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { ApiError, api } from '../lib/api'
import { formatTimeInZone, getLocalDateString, shiftMonthString } from '../lib/venue-calendar'
import type {
  VenueAvailabilityCalendarDay,
  VenueAvailabilityCalendarResponse,
  VenueAvailabilitySlot,
  VenueReservation,
} from '../types/venue'

function getBookingErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback
  if (error.status === 401) return 'Pro rezervaci se prosím přihlaste.'
  if (error.status === 409) return 'Tento stůl byl mezitím obsazen. Vyberte prosím jiný termín.'
  if (error.status === 400) return error.message || 'Zkontrolujte zvolený termín a počet hráčů.'
  return fallback
}

export function useVenueAvailabilityCalendar(venueProfileId: string, timeZone: string) {
  const { isAuthenticated, login } = useAuth()
  const [month, setMonth] = useState(() => getLocalDateString(timeZone).slice(0, 7))
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateString(timeZone))
  const [durationMinutes, setDurationMinutes] = useState(120)
  const [partySize, setPartySize] = useState(2)
  const [note, setNote] = useState('')
  const [calendarDays, setCalendarDays] = useState<VenueAvailabilityCalendarDay[]>([])
  const [calendarLoading, setCalendarLoading] = useState(true)
  const [slots, setSlots] = useState<VenueAvailabilitySlot[]>([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [selectedSlotStartAt, setSelectedSlotStartAt] = useState<string | null>(null)
  const [bookingTableId, setBookingTableId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const today = getLocalDateString(timeZone)
  const currentMonth = today.slice(0, 7)
  const maxMonth = shiftMonthString(currentMonth, 2)

  useEffect(() => {
    let isCancelled = false
    setCalendarLoading(true)
    setErrorMessage(null)

    api
      .get<VenueAvailabilityCalendarResponse>(
        `/venues/${venueProfileId}/availability/calendar`,
        { month, durationMinutes, partySize }
      )
      .then((res) => {
        if (isCancelled) return
        setCalendarDays(res.days)
        setSelectedDate((current) => {
          const curDay = res.days.find((d) => d.date === current)
          if (curDay && (curDay.status === 'AVAILABLE' || curDay.status === 'FULL')) {
            return current
          }
          const firstAvailable = res.days.find((d) => d.status === 'AVAILABLE')
          if (firstAvailable) return firstAvailable.date
          const firstBookable = res.days.find((d) => d.status === 'FULL')
          return firstBookable?.date ?? `${month}-01`
        })
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setErrorMessage(
            getBookingErrorMessage(error, 'Kalendář dostupnosti se nepodařilo načíst.')
          )
        }
      })
      .finally(() => {
        if (!isCancelled) setCalendarLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [venueProfileId, month, durationMinutes, partySize, refreshTick])

  const selectedDayMeta = calendarDays.find((d) => d.date === selectedDate) ?? null

  useEffect(() => {
    if (!selectedDate || !selectedDayMeta) {
      setSlots([])
      return
    }
    if (selectedDayMeta.status !== 'AVAILABLE' && selectedDayMeta.status !== 'FULL') {
      setSlots([])
      setSelectedSlotStartAt(null)
      return
    }

    let isCancelled = false
    setSlotsLoading(true)
    api
      .get<{ slots: VenueAvailabilitySlot[] }>(`/venues/${venueProfileId}/availability`, {
        date: selectedDate,
        durationMinutes,
        partySize,
      })
      .then((res) => {
        if (isCancelled) return
        setSlots(res.slots)
        setSelectedSlotStartAt((prev) => {
          if (prev && res.slots.some((s) => s.startAt === prev)) return prev
          const firstWithFreeTable = res.slots.find((s) => s.tables.some((t) => t.isAvailable))
          return firstWithFreeTable?.startAt ?? res.slots[0]?.startAt ?? null
        })
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setErrorMessage(
            getBookingErrorMessage(error, 'Časy pro vybraný den se nepodařilo načíst.')
          )
        }
      })
      .finally(() => {
        if (!isCancelled) setSlotsLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [venueProfileId, selectedDate, selectedDayMeta?.status, durationMinutes, partySize, refreshTick])

  const handleBookTable = useCallback(
    async (tableId: string) => {
      if (!selectedSlotStartAt) return
      if (!isAuthenticated) {
        await login()
        return
      }
      setErrorMessage(null)
      setSuccessMessage(null)
      setBookingTableId(tableId)
      try {
        const { reservation } = await api.post<{ reservation: VenueReservation }>(
          `/venues/${venueProfileId}/reservations`,
          {
            tableId,
            startAt: selectedSlotStartAt,
            durationMinutes,
            partySize,
            note: note.trim() || null,
          }
        )
        setSuccessMessage(
          `Rezervace stolu ${reservation.table.name} byla potvrzena na ${formatTimeInZone(selectedSlotStartAt, timeZone)}.`
        )
        setNote('')
        setRefreshTick((t) => t + 1)
      } catch (error: unknown) {
        setErrorMessage(
          getBookingErrorMessage(error, 'Rezervaci se nepodařilo vytvořit. Zkuste to znovu.')
        )
      } finally {
        setBookingTableId(null)
      }
    },
    [selectedSlotStartAt, isAuthenticated, login, venueProfileId, durationMinutes, partySize, note, timeZone]
  )

  return {
    month,
    canGoPrevMonth: month > currentMonth,
    canGoNextMonth: month < maxMonth,
    goToPrevMonth: () => setMonth((m) => shiftMonthString(m, -1)),
    goToNextMonth: () => setMonth((m) => shiftMonthString(m, 1)),
    selectedDate,
    setSelectedDate: (date: string) => {
      setSelectedDate(date)
      setErrorMessage(null)
      setSuccessMessage(null)
    },
    selectedDayMeta,
    durationMinutes,
    setDurationMinutes,
    partySize,
    setPartySize,
    note,
    setNote,
    calendarDays,
    calendarLoading,
    slots,
    slotsLoading,
    selectedSlotStartAt,
    setSelectedSlotStartAt,
    bookingTableId,
    errorMessage,
    successMessage,
    isAuthenticated,
    login,
    handleBookTable,
  }
}
