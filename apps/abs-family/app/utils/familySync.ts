import type { Ref } from 'vue'
import type { FamilyMember } from '@abs-family/shared'

export type SyncStatus = 'local' | 'signedout' | 'pending' | 'syncing' | 'synced' | 'offline' | 'error'

const STATUS_LABEL: Record<SyncStatus, string> = { local: 'Local only', signedout: 'Not signed in', pending: 'Waiting to upload', syncing: 'Syncing…', synced: 'Synced', offline: 'Offline', error: 'Sync error' }

/** Status wording shown to people; waiting edits are always counted so "Synced" really means everything is uploaded. */
export const syncLabel = (status: SyncStatus, pending: number) => {
  if (!pending || status === 'syncing') return STATUS_LABEL[status]
  return status === 'pending' ? `${pending} to upload` : `${STATUS_LABEL[status]} · ${pending} to upload`
}

const PUSHED_KEY = 'abs-family:pushed:v1'

const toRow = (m: FamilyMember) => ({
  id: m.id, name: m.name, gender: m.gender, birth_date: m.birthDate, position: m.position, father_id: m.fatherId, mother_id: m.motherId,
  spouse_ids: m.spouseIds, ex_spouse_ids: m.exSpouseIds, updated_at: m.updatedAt, deleted_at: m.deletedAt,
})
const fromRow = (r: Record<string, any>): FamilyMember => ({
  id: r.id, name: r.name, gender: r.gender, birthDate: r.birth_date, position: r.position ?? null, fatherId: r.father_id, motherId: r.mother_id,
  spouseIds: r.spouse_ids, exSpouseIds: r.ex_spouse_ids, updatedAt: r.updated_at, deletedAt: r.deleted_at,
})
const ts = (s: string) => Date.parse(s)

/**
 * Background sync, per-row last-write-wins on updatedAt. Each run pulls every row (the tree is small, and this is immune to
 * device clock skew), keeps the newer copy of each, then pushes rows the server lacks or has older. Local data is never blocked on it.
 * `pushed` remembers, per row, the updatedAt the server is known to have, so `pending` (rows not yet uploaded) is known instantly
 * on every edit and survives reloads.
 */
export function startFamilySync(all: Ref<FamilyMember[]>, status: Ref<SyncStatus>, pending: Ref<number>) {
  if (!hasSupabase()) { status.value = 'local'; return async () => {} }
  const sb = useSupabase()
  let running = false
  let again = false
  let current: Promise<void> = Promise.resolve() // callers asking while a sync runs wait for it
  const pushed: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem(PUSHED_KEY) ?? '{}') } catch { return {} } })()
  const recount = () => { pending.value = all.value.filter((l) => pushed[l.id] !== l.updatedAt).length }
  recount()

  const sync = (): Promise<void> => {
    if (running) { again = true; return current }
    return (current = run())
  }
  const run = async () => {
    running = true
    try {
      status.value = 'syncing'
      const { data, error } = await sb.from('family_members').select('*')
      if (error) throw error
      const remote = new Map((data ?? []).map((r) => [r.id as string, fromRow(r)]))

      const have = new Set(all.value.map((x) => x.id))
      const merged = all.value.map((l) => { const r = remote.get(l.id); return r && ts(r.updatedAt) > ts(l.updatedAt) ? r : l })
      const added = [...remote.values()].filter((r) => !have.has(r.id))
      if (added.length || merged.some((x, i) => x !== all.value[i])) all.value = [...merged, ...added]

      for (const l of all.value) {
        const r = remote.get(l.id)
        if (r && ts(r.updatedAt) >= ts(l.updatedAt)) pushed[l.id] = l.updatedAt // the server already has this version
      }
      const push = all.value.filter((l) => { const r = remote.get(l.id); return !r || ts(l.updatedAt) > ts(r.updatedAt) })
      if (push.length) {
        const sent = push.map((l) => [l.id, l.updatedAt] as const) // edits made during the upload stay pending
        const { error: e } = await sb.from('family_members').upsert(push.map(toRow))
        if (e) throw e
        for (const [id, at] of sent) pushed[id] = at
      }
      localStorage.setItem(PUSHED_KEY, JSON.stringify(pushed))
      recount()
      status.value = pending.value ? 'pending' : 'synced'
    } catch (e) {
      console.warn('family sync failed', e)
      status.value = navigator.onLine ? 'error' : 'offline'
    } finally {
      running = false
      if (again) { again = false; sync() }
    }
  }

  let timer: ReturnType<typeof setTimeout>
  watch(all, () => {
    recount()
    if (!pending.value) return
    if (!running && status.value !== 'offline' && status.value !== 'error') status.value = 'pending' // show it before the upload starts
    clearTimeout(timer)
    timer = setTimeout(sync, 400)
  }, { deep: true })
  window.addEventListener('online', sync)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && sync())
  sync()
  return sync
}
