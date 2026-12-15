import type { Ref } from 'vue'
import type { FamilyMember } from '@abs-family/shared'

export type SyncStatus = 'local' | 'signedout' | 'syncing' | 'synced' | 'offline' | 'error'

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
 */
export function startFamilySync(all: Ref<FamilyMember[]>, status: Ref<SyncStatus>) {
  if (!hasSupabase()) { status.value = 'local'; return async () => {} }
  const sb = useSupabase()
  let running = false
  let again = false

  const sync = async () => {
    if (running) { again = true; return }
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

      const push = all.value.filter((l) => { const r = remote.get(l.id); return !r || ts(l.updatedAt) > ts(r.updatedAt) })
      if (push.length) {
        const { error: e } = await sb.from('family_members').upsert(push.map(toRow))
        if (e) throw e
      }
      status.value = 'synced'
    } catch (e) {
      console.warn('family sync failed', e)
      status.value = navigator.onLine ? 'error' : 'offline'
    } finally {
      running = false
      if (again) { again = false; sync() }
    }
  }

  let timer: ReturnType<typeof setTimeout>
  watch(all, () => { clearTimeout(timer); timer = setTimeout(sync, 1500) }, { deep: true })
  window.addEventListener('online', sync)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && sync())
  sync()
  return sync
}
