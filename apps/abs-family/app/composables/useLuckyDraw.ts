export interface Entrant { id: string; name: string; /** father's name, when known (absent in sessions made before it was added) */ father?: string | null; absent: boolean }

export interface DrawSession {
  id: string
  name: string
  /** what the names came from, for display only */
  source: string
  createdAt: string
  /** a snapshot: later edits to the family or the RSVPs do not change a running draw */
  entrants: Entrant[]
  /** revealed winners, in draw order */
  picked: string[]
  /** paper held in the hand, not revealed yet */
  pending: string | null
}

const KEY = 'abs-family:lucky-draw:v1'
const sessions = ref<DrawSession[]>([])
let started = false

/** Sessions live in this browser only (never uploaded) and are written back on every change, so a reload or closed app resumes. */
export const useLuckyDraw = () => {
  if (import.meta.client && !started) {
    started = true
    try { sessions.value = JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { /* corrupt: start empty */ }
    // detached scope: a watcher made in a page's setup would stop when that page unmounts, and saving would silently end
    effectScope(true).run(() => watch(sessions, (v) => {
      try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { console.warn('lucky draw: could not save sessions on this device') }
    }, { deep: true }))
  }
  return {
    sessions,
    create(name: string, source: string, entrants: Entrant[]) {
      const id = crypto.randomUUID()
      sessions.value.unshift({ id, name, source, createdAt: new Date().toISOString(), entrants, picked: [], pending: null })
      return id
    },
    remove(id: string) { sessions.value = sessions.value.filter((s) => s.id !== id) },
  }
}
