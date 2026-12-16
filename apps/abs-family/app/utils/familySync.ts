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
  id: m.id, name: m.name, gender: m.gender, birth_date: m.birthDate, position: m.position, image_url: m.imageUrl ?? null, deceased: !!m.deceased, death_date: m.deceased ? m.deathDate ?? null : null, animal: !!m.animal, animal_type: m.animal ? m.animalType ?? null : null, father_id: m.fatherId, mother_id: m.motherId,
  spouse_ids: m.spouseIds, ex_spouse_ids: m.exSpouseIds, updated_at: m.updatedAt, deleted_at: m.deletedAt,
})
const fromRow = (r: Record<string, any>): FamilyMember => ({
  id: r.id, name: r.name, gender: r.gender, birthDate: r.birth_date, position: r.position ?? null, imageUrl: r.image_url ?? null, deceased: !!r.deceased, deathDate: r.death_date ?? null, animal: !!r.animal, animalType: r.animal_type ?? null, fatherId: r.father_id, motherId: r.mother_id,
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

  // One request for speed. If the server refuses it, retry row by row (parents first, in passes) so a single bad row
  // can't block everyone else; returns the ids that still failed.
  const upload = async (rows: ReturnType<typeof toRow>[]) => {
    const { error } = await sb.from('family_members').upsert(rows)
    if (!error) return []
    console.warn('family bulk upload failed, retrying row by row', error)
    let left = rows
    while (left.length) {
      const next: typeof rows = []
      for (const r of left) {
        const { error: e } = await sb.from('family_members').upsert(r)
        if (e) { next.push(r); console.warn('family row upload failed', r.id, e) }
      }
      if (next.length === left.length) break // no progress this pass
      left = next
    }
    return left.map((r) => r.id)
  }
  let fails = 0
  let retry: ReturnType<typeof setTimeout>

  const sync = (): Promise<void> => {
    if (running) { again = true; return current }
    return (current = run())
  }
  const run = async () => {
    running = true
    try {
      status.value = 'syncing'
      // cheap pull: just id + time for everyone, then full rows only for what is newer or unknown here
      const { data: heads, error } = await sb.from('family_members').select('id, updated_at')
      if (error) throw error
      const localAt = new Map(all.value.map((l) => [l.id, ts(l.updatedAt)]))
      const want = (heads ?? []).filter((h) => !(localAt.get(h.id) !== undefined && localAt.get(h.id)! >= ts(h.updated_at))).map((h) => h.id as string)
      const rows: Record<string, any>[] = []
      for (let i = 0; i < want.length; i += 100) { // chunked so the request URL stays short
        const { data, error: e } = await sb.from('family_members').select('*').in('id', want.slice(i, i + 100))
        if (e) throw e
        rows.push(...(data ?? []))
      }
      const remote = new Map((heads ?? []).map((h) => [h.id as string, { id: h.id, updatedAt: h.updated_at } as FamilyMember]))
      for (const r of rows) remote.set(r.id, fromRow(r))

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
        const failed = await upload(push.map(toRow))
        const bad = new Set(failed)
        for (const [id, at] of sent) if (!bad.has(id)) pushed[id] = at
        if (failed.length) throw new Error(`${failed.length} member(s) could not be uploaded`)
      }
      fails = 0
      recount()
      status.value = pending.value ? 'pending' : 'synced'
    } catch (e) {
      console.warn('family sync failed', e)
      status.value = navigator.onLine ? 'error' : 'offline'
      clearTimeout(retry)
      if (navigator.onLine) retry = setTimeout(sync, Math.min(30000, 2000 * 2 ** fails++)) // keep trying, don't wait for the next edit
    } finally {
      localStorage.setItem(PUSHED_KEY, JSON.stringify(pushed))
      recount()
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
  // Phones freeze the page when you switch apps, which can stall an upload. On the way out, send what is waiting with
  // keepalive (the browser finishes it anyway); the next sync then sees the server is up to date.
  // shortcut: last write wins without comparing to the server, and capped at ~64KB; upgrade if two people edit at once.
  const flush = () => {
    const rows = all.value.filter((l) => pushed[l.id] !== l.updatedAt).map(toRow)
    const body = JSON.stringify(rows)
    if (!rows.length || body.length > 60000) return
    const { supabaseUrl, supabaseKey } = useRuntimeConfig().public
    fetch(`${supabaseUrl.startsWith('/') ? location.origin : ''}${supabaseUrl}/rest/v1/family_members?on_conflict=id`, {
      method: 'POST', keepalive: true, body,
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
    }).catch(() => {})
  }
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'visible' ? sync() : flush()))
  window.addEventListener('pagehide', flush)
  sync()
  return sync
}
