import type { FamilyEvent } from '@abs-family/shared'

const CACHE = 'abs-family:events:v1'
type Draft = Pick<FamilyEvent, 'name' | 'date' | 'place' | 'link' | 'mapLink' | 'startTime' | 'endTime' | 'details'>
type Row = { id: string; name: string; date: string; place: string | null; link: string | null; map_link: string | null; start_time: string | null; end_time: string | null; details: string | null }
const hm = (t: string | null) => t?.slice(0, 5) ?? null // the database sends HH:MM:SS
const fromRow = (r: Row): FamilyEvent => ({ id: r.id, name: r.name, date: r.date, place: r.place, link: r.link, mapLink: r.map_link, startTime: hm(r.start_time), endTime: hm(r.end_time), details: r.details })
const toRow = ({ startTime, endTime, mapLink, ...d }: Partial<Draft>) => ({ ...d, ...(mapLink !== undefined && { map_link: mapLink }), ...(startTime !== undefined && { start_time: startTime }), ...(endTime !== undefined && { end_time: endTime }) })

/** Events live online in `events`; the last list is cached so pages show something while offline. */
export const useEvents = () => {
  const events = useState<FamilyEvent[]>('events', () => [])
  const loading = useState('events-loading', () => true)
  const error = useState('events-error', () => '')
  const fail = (e: unknown, what: string) => {
    console.warn('events', what, e)
    return new Error(`Could not ${what}. Check your connection and try again.`)
  }

  const load = async () => {
    if (import.meta.server) return
    if (!events.value.length) {
      try { events.value = JSON.parse(localStorage.getItem(CACHE) ?? '[]') } catch { /* ignore a broken cache */ }
    }
    error.value = ''
    try {
      if (!hasSupabase()) throw new Error('Events are stored online, and the online database is not set up here.')
      const { data, error: e } = await useSupabase().from('events').select('id, name, date, place, link, map_link, start_time, end_time, details')
      if (e) throw e
      events.value = (data ?? []).map(fromRow)
      localStorage.setItem(CACHE, JSON.stringify(events.value))
    } catch (e) {
      error.value = e instanceof Error && e.message.startsWith('Events') ? e.message : fail(e, 'load the events').message
    } finally {
      loading.value = false
    }
  }

  const write = async (what: string, run: () => PromiseLike<{ error: unknown }>) => {
    try {
      const { error: e } = await run()
      if (e) throw e
    } catch (e) { throw fail(e, what) }
    await load()
  }

  return {
    events, loading, error, load,
    async add(d: Draft) {
      const { data, error: e } = await useSupabase().from('events').insert(toRow(d)).select('id').single()
      if (e || !data) throw fail(e, 'add the event')
      await load()
      return data.id as string
    },
    update: (id: string, d: Partial<Draft>) =>
      write('save the event', () => useSupabase().from('events').update({ ...toRow(d), updated_at: new Date().toISOString() }).eq('id', id)),
    remove: (id: string) => write('delete the event', () => useSupabase().from('events').delete().eq('id', id)),
  }
}
