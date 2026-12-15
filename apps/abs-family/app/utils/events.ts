const local = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d)
}
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

export const eventParts = (iso: string) => {
  const d = local(iso)
  return {
    day: String(d.getDate()),
    month: d.toLocaleString('en-GB', { month: 'short' }),
    full: d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  }
}

/** Whole days from today to the event (0 = today, negative = past). */
export const daysUntil = (iso: string, today = new Date()) => Math.round((local(iso).getTime() - midnight(today).getTime()) / 86400000)

/** An event is open until the end of its day. */
export const isUpcoming = (iso: string, today = new Date()) => daysUntil(iso, today) >= 0

export const countdown = (iso: string, today = new Date()) => {
  const n = daysUntil(iso, today)
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n > 1 ? `In ${n} days` : `${-n} day${n === -1 ? '' : 's'} ago`
}

const clock = (t: string) => {
  const [h, m] = t.split(':').map(Number) as [number, number]
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}
export const timeRange = (start: string | null, end: string | null) => (start ? clock(start) + (end ? ` – ${clock(end)}` : '') : '')
