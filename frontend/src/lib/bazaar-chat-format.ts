const timeFormatter = new Intl.DateTimeFormat('cs-CZ', { hour: '2-digit', minute: '2-digit' })
const dateFormatter = new Intl.DateTimeFormat('cs-CZ', { day: 'numeric', month: 'numeric' })
const dateTimeFormatter = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'short', timeStyle: 'short' })

export function formatMessageTime(isoDate: string): string {
  const date = new Date(isoDate)
  const isToday = date.toDateString() === new Date().toDateString()
  return isToday ? timeFormatter.format(date) : dateFormatter.format(date)
}

export function formatMessageDateTime(isoDate: string): string {
  return dateTimeFormatter.format(new Date(isoDate))
}

export function formatUnreadMessages(count: number): string {
  if (count === 1) return 'Máte 1 nepřečtenou zprávu'
  if (count >= 2 && count <= 4) return `Máte ${count} nepřečtené zprávy`
  return `Máte ${count} nepřečtených zpráv`
}