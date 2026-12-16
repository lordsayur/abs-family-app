import type { FamilyMember } from '@abs-family/shared'

export const ROOT_ID = '3f6c1a52-8d0e-4b7a-9c11-5a2e7d4b6f01'
const BADRIAH_ID = '7b9e2d84-1c35-4f6a-8e02-6d3a9c5e1b02' // keep both in sync with the protect_root trigger in supabase/migrations

export type Draft = Pick<FamilyMember, 'name' | 'gender' | 'birthDate' | 'position'>

const SEED_AT = '2026-01-01T00:00:00.000Z'
const now = () => new Date().toISOString()
const m = (id: string, name: string, gender: FamilyMember['gender'], rel: Partial<FamilyMember> = {}): FamilyMember =>
  ({ id, name, gender, birthDate: null, position: null, imageUrl: null, deceased: false, deathDate: null, animal: false, animalType: null, fatherId: null, motherId: null, spouseIds: [], exSpouseIds: [], updatedAt: SEED_AT, deletedAt: null, ...rel })

const SEED: FamilyMember[] = [
  m(ROOT_ID, 'Haji Mohammad Salleh', 'male', { spouseIds: [BADRIAH_ID] }),
  m(BADRIAH_ID, 'Hajah Badriah', 'female', { spouseIds: [ROOT_ID] }),
]

export const FAMILY_STORAGE_KEY = 'abs-family:members:v2'
const LEGACY_KEY = 'abs-family:members:v1' // before sync: string ids for the root couple, no timestamps
let hydrated = false
let syncNow: () => Promise<void> = async () => {}

const load = (): FamilyMember[] | undefined => {
  try {
    const v2 = localStorage.getItem(FAMILY_STORAGE_KEY)
    if (v2) return JSON.parse(v2)
    const v1 = localStorage.getItem(LEGACY_KEY)
    if (v1) {
      const rows = JSON.parse(v1.replaceAll('"salleh"', `"${ROOT_ID}"`).replaceAll('"badriah"', `"${BADRIAH_ID}"`))
      return rows.map((x: FamilyMember) => ({ ...x, updatedAt: x.updatedAt ?? now(), deletedAt: x.deletedAt ?? null, animal: !!x.animal, animalType: x.animalType ?? null }))
    }
  } catch { /* corrupt data: fall back to the seed */ }
}

/**
 * Local-first store. Reads localStorage first and writes every change straight back; startFamilySync then
 * reconciles with Supabase in the background (when configured and signed in). `all` keeps soft-deleted rows
 * so deletions can sync; `members` is what the UI sees.
 */
export const useFamilyMembers = () => {
  const all = useState<FamilyMember[]>('family-members', () => SEED.map((x) => ({ ...x })))
  const status = useState<SyncStatus>('sync-status', () => 'local')
  const pending = useState('sync-pending', () => 0)
  if (import.meta.client && !hydrated) {
    hydrated = true
    const saved = load()
    if (saved?.length) all.value = saved
    watch(all, (v) => localStorage.setItem(FAMILY_STORAGE_KEY, JSON.stringify(v)), { deep: true })
    syncNow = startFamilySync(all, status, pending)
  }
  const members = computed(() => all.value.filter((x) => !x.deletedAt))
  const get = (id?: string | null) => (id ? members.value.find((x) => x.id === id) : undefined)
  const need = (id: string) => get(id) ?? (() => { throw new Error(`Member ${id} not found`) })()
  const touch = (...rows: FamilyMember[]) => rows.forEach((r) => { r.updatedAt = now() })
  const create = (d: Draft, rel: Partial<FamilyMember>): FamilyMember => {
    all.value.push(m(crypto.randomUUID(), d.name.trim(), d.gender, { birthDate: d.birthDate, position: d.position, updatedAt: now(), ...rel }))
    return all.value.at(-1)!
  }
  const link = (a: FamilyMember, b: FamilyMember, key: 'spouseIds' | 'exSpouseIds' = 'spouseIds') => {
    a[key].push(b.id)
    b[key].push(a.id)
    touch(a, b)
  }
  // parents of one child become spouses; if a marriage rule blocks an active one, record it as ended
  const marry = (a: FamilyMember, b: FamilyMember) => {
    if ([...a.spouseIds, ...a.exSpouseIds].includes(b.id) || !a.gender || !b.gender || a.gender === b.gender) return
    link(a, b, canAddSpouse(a) && canAddSpouse(b) ? 'spouseIds' : 'exSpouseIds')
  }

  const PROTECTED = new Set([ROOT_ID, BADRIAH_ID]) // the root couple anchors the whole tree
  const deleteBlocker = (id: string) => {
    if (PROTECTED.has(id)) return 'The root couple cannot be deleted.'
    // a child must keep at least one parent or it drops out of the tree
    const orphans = members.value.filter((c) => (c.fatherId === id || c.motherId === id) && !(c.fatherId === id ? c.motherId : c.fatherId))
    return orphans.length ? `Delete their children first (${orphans.map((c) => c.name).join(', ')}).` : null
  }

  return {
    members,
    status,
    pending,
    syncNow: () => syncNow(),
    get,
    deleteBlocker,
    async update(id: string, patch: Partial<Draft> & { imageUrl?: string | null; deceased?: boolean; deathDate?: string | null; animal?: boolean; animalType?: string | null }) {
      const x = need(id)
      if (patch.gender !== undefined && patch.gender !== x.gender && isGenderLocked(x, members.value)) throw new Error('Gender is locked')
      Object.assign(x, patch)
      touch(x)
    },
    async remove(id: string) {
      const why = deleteBlocker(id)
      if (why) throw new Error(why)
      const target = need(id)
      for (const x of members.value) {
        const refs = x.spouseIds.includes(id) || x.exSpouseIds.includes(id) || x.fatherId === id || x.motherId === id
        if (!refs) continue
        x.spouseIds = x.spouseIds.filter((s) => s !== id)
        x.exSpouseIds = x.exSpouseIds.filter((s) => s !== id)
        if (x.fatherId === id) x.fatherId = null
        if (x.motherId === id) x.motherId = null
        touch(x)
      }
      target.deletedAt = now()
      touch(target)
    },
    async endMarriage(id: string, spouseId: string) {
      const a = need(id), b = need(spouseId)
      if (!a.spouseIds.includes(b.id)) throw new Error('Not currently married')
      a.spouseIds = a.spouseIds.filter((x) => x !== b.id); a.exSpouseIds.push(b.id)
      b.spouseIds = b.spouseIds.filter((x) => x !== a.id); b.exSpouseIds.push(a.id)
      touch(a, b)
    },
    async addSpouse(id: string, d: Draft) {
      const a = need(id)
      if (!canAddSpouse(a)) throw new Error('Cannot add another active spouse')
      const s = create({ ...d, gender: a.gender === 'male' ? 'female' : 'male' }, {})
      link(a, s)
      return s
    },
    async addParent(id: string, kind: 'father' | 'mother', d: Draft) {
      const child = need(id)
      const key = kind === 'father' ? 'fatherId' : 'motherId'
      if (child[key]) throw new Error(`Already has a ${kind}`)
      const p = create({ ...d, gender: kind === 'father' ? 'male' : 'female' }, {})
      child[key] = p.id
      touch(child)
      const other = get(child[kind === 'father' ? 'motherId' : 'fatherId'])
      if (other) marry(p, other)
      return p
    },
    /** Children are added from the mother. `otherParentId` (the father): undefined = her active husband, else her only husband; null = unknown. */
    async addChildren(id: string, drafts: Draft[], otherParentId?: string | null) {
      const a = need(id)
      if (a.gender !== 'female') throw new Error('Children are added from the mother')
      const everyone = [...a.spouseIds, ...a.exSpouseIds]
      const sp = get(otherParentId === undefined ? (everyone.length === 1 ? everyone[0] : a.spouseIds.length === 1 ? a.spouseIds[0] : null) : otherParentId)
      return drafts.map((d) => create(d, { fatherId: sp?.id ?? null, motherId: a.id }))
    },
  }
}
