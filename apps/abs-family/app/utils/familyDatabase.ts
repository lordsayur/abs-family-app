import type { FamilyMember } from '@abs-family/shared'

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export interface Row {
  m: FamilyMember
  /** current age; null when unknown or deceased (there is no date of death) */
  age: number | null
  deceased: boolean
  /** age when they died; needs both dates */
  ageAtDeath: number | null
  month: number | null
  /** has a current spouse */
  married: boolean
  spouses: string
  exSpouses: string
  father: string
  mother: string
  children: number
  generation: number | null
  missing: string[]
  /** birthday falls within the next 30 days */
  soon: boolean
}

const DAY = 86400000

/** Whole years from `from` to `to` (both YYYY-MM-DD); null when either is missing or `to` is before `from`. */
const ageOn = (from: string | null, to: string | null) => {
  if (!from || !to || to < from) return null
  const [y, mo, d] = from.split('-').map(Number) as [number, number, number]
  const [y2, mo2, d2] = to.split('-').map(Number) as [number, number, number]
  return y2 - y - (mo2 > mo || (mo2 === mo && d2 >= d) ? 0 : 1)
}

/** One display row per member (soft-deleted members must already be filtered out). `generations` maps member id → generation number. */
export function buildRows(members: FamilyMember[], generations: Map<string, number>, today = new Date()): Row[] {
  const byId = new Map(members.map((m) => [m.id, m]))
  const names = (ids: string[]) => ids.map((i) => byId.get(i)?.name).filter(Boolean).join('; ')
  const kids = new Map<string, number>()
  for (const c of members) for (const p of [c.fatherId, c.motherId]) if (p) kids.set(p, (kids.get(p) ?? 0) + 1)
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate())

  return members.map((m) => {
    let age: number | null = null
    let month: number | null = null
    let soon = false
    if (m.birthDate) {
      const [y, mo, d] = m.birthDate.split('-').map(Number) as [number, number, number]
      month = mo
      const had = t0.getMonth() + 1 > mo || (t0.getMonth() + 1 === mo && t0.getDate() >= d)
      age = m.deceased ? null : Math.max(0, t0.getFullYear() - y - (had ? 0 : 1))
      let next = new Date(t0.getFullYear(), mo - 1, d)
      if (next < t0) next = new Date(t0.getFullYear() + 1, mo - 1, d)
      soon = !m.deceased && (next.getTime() - t0.getTime()) / DAY <= 30
    }
    return {
      m, age, month, soon, deceased: !!m.deceased, ageAtDeath: m.deceased ? ageOn(m.birthDate, m.deathDate) : null,
      married: m.spouseIds.length > 0,
      spouses: names(m.spouseIds),
      exSpouses: names(m.exSpouseIds),
      father: byId.get(m.fatherId ?? '')?.name ?? '',
      mother: byId.get(m.motherId ?? '')?.name ?? '',
      children: kids.get(m.id) ?? 0,
      generation: generations.get(m.id) ?? null,
      missing: [isDefaultName(m.name) && 'Name', !m.gender && 'Gender', !m.birthDate && 'Birthday', m.position == null && 'Position'].filter(Boolean) as string[],
    }
  })
}

export interface Col {
  key: string
  label: string
  /** plain value: used for sorting and for the CSV */
  val: (r: Row) => string | number | null
  /** what the table shows, when different from `val` */
  show?: (r: Row) => string
  /** sort key, when different from `val` */
  sort?: (r: Row) => string | number | null
  /** shown unless the user hides it */
  on: boolean
  num?: boolean
}

const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
const cap = (s: string | null) => (s ? s[0]!.toUpperCase() + s.slice(1) : '')

export const COLUMNS: Col[] = [
  { key: 'position', label: 'Position', val: (r) => r.m.position, on: false, num: true },
  { key: 'name', label: 'Name', val: (r) => r.m.name, on: true },
  { key: 'gender', label: 'Gender', val: (r) => cap(r.m.gender), on: true },
  { key: 'birthday', label: 'Birthday', val: (r) => r.m.birthDate, show: (r) => (r.m.birthDate ? fmtDate(r.m.birthDate) : ''), on: true },
  { key: 'age', label: 'Age', val: (r) => r.age, on: true, num: true },
  { key: 'month', label: 'Birth month', val: (r) => (r.month ? MONTHS[r.month - 1]! : ''), sort: (r) => r.month, on: false },
  { key: 'status', label: 'Status', val: (r) => (r.deceased ? 'Deceased' : 'Alive'), on: true },
  { key: 'died', label: 'Died', val: (r) => (r.deceased ? r.m.deathDate : null), show: (r) => (r.m.deathDate && r.deceased ? fmtDate(r.m.deathDate) : ''), on: false },
  { key: 'ageAtDeath', label: 'Age at death', val: (r) => r.ageAtDeath, on: false, num: true },
  { key: 'married', label: 'Married', val: (r) => (r.married ? 'Yes' : 'No'), on: true },
  { key: 'spouses', label: 'Spouse(s)', val: (r) => r.spouses, on: false },
  { key: 'exSpouses', label: 'Ex-spouse(s)', val: (r) => r.exSpouses, on: false },
  { key: 'father', label: 'Father', val: (r) => r.father, on: false },
  { key: 'mother', label: 'Mother', val: (r) => r.mother, on: false },
  { key: 'children', label: 'Children', val: (r) => r.children, on: false, num: true },
  { key: 'generation', label: 'Generation', val: (r) => r.generation, on: false, num: true },
  { key: 'missing', label: 'Missing details', val: (r) => r.missing.join(', '), on: false },
]

export interface Filters {
  q: string
  gender: '' | 'male' | 'female' | 'none'
  month: '' | 'none' | number
  ageMin: number | '' | null
  ageMax: number | '' | null
  marital: '' | 'married' | 'single' | 'former'
  generation: '' | number
  /** ids of fathers or mothers: show the children of any of them */
  parents: string[]
  /** also include grandchildren and everyone further down */
  deep: boolean
  children: '' | 'yes' | 'no'
  status: '' | 'alive' | 'deceased'
  missingOnly: boolean
  soon: boolean
}

export const emptyFilters = (): Filters => ({ q: '', gender: '', month: '', ageMin: null, ageMax: null, marital: '', generation: '', parents: [], deep: false, children: '', status: '', missingOnly: false, soon: false })

export const DEPTHS = [[1, 'Children only'], [2, 'Children and grandchildren'], [3, 'Up to 3 generations down'], [4, 'Up to 4 generations down'], [0, 'All descendants']] as const

const num = (v: number | '' | null) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** Ids of everyone descended from `id`, down to `depth` generations (0 = no limit). */
export function descendants(rows: Row[], id: string, depth: number): Set<string> {
  const kids = new Map<string, string[]>()
  for (const { m } of rows) for (const p of [m.fatherId, m.motherId]) if (p) kids.set(p, [...(kids.get(p) ?? []), m.id])
  const found = new Set<string>()
  let level = [id]
  for (let n = 1; level.length && (!depth || n <= depth); n++) {
    level = level.flatMap((p) => kids.get(p) ?? []).filter((c) => !found.has(c) && c !== id) // the guard also stops a bad loop in the data
    level.forEach((c) => found.add(c))
  }
  return found
}

export function applyFilters(rows: Row[], f: Filters): Row[] {
  const line = f.parents.length ? new Set(f.parents.flatMap((p) => [...descendants(rows, p, f.deep ? 0 : 1)])) : null
  const q = f.q.trim().toLowerCase()
  const lo = num(f.ageMin)
  const hi = num(f.ageMax)
  return rows.filter((r) => {
    if (line && !line.has(r.m.id)) return false
    if (q && !r.m.name.toLowerCase().includes(q)) return false
    if (f.gender && (f.gender === 'none' ? r.m.gender : r.m.gender !== f.gender)) return false
    if (f.month && (f.month === 'none' ? r.month : r.month !== f.month)) return false
    if ((lo !== null || hi !== null) && (r.age === null || (lo !== null && r.age < lo) || (hi !== null && r.age > hi))) return false // no birthday = no age
    if (f.marital === 'married' && !r.married) return false
    if (f.marital === 'single' && r.married) return false
    if (f.marital === 'former' && !r.m.exSpouseIds.length) return false
    if (f.generation && r.generation !== f.generation) return false
    if (f.status && (f.status === 'deceased') !== r.deceased) return false
    if (f.children === 'yes' && !r.children) return false
    if (f.children === 'no' && r.children) return false
    if (f.missingOnly && !r.missing.length) return false
    if (f.soon && !r.soon) return false
    return true
  })
}

/** How many filters are switched on. */
export const activeFilters = (f: Filters) =>
  [f.q.trim(), f.gender, f.month, num(f.ageMin) !== null || num(f.ageMax) !== null, f.marital, f.generation, f.parents.length, f.children, f.status, f.missingOnly, f.soon].filter(Boolean).length

/** Sorts by a column; empty values always go last. */
export function sortRows(rows: Row[], col: Col, dir: 1 | -1): Row[] {
  const key = col.sort ?? col.val
  return [...rows].sort((a, b) => {
    const x = key(a), y = key(b)
    const ex = x === null || x === '', ey = y === null || y === ''
    if (ex || ey) return ex === ey ? 0 : ex ? 1 : -1
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { sensitivity: 'base' })) * dir
  })
}

/**
 * CSV of exactly the given columns and rows. Names are editable by anyone, so text starting with = + - @ is
 * prefixed with ' to stop spreadsheets running it as a formula; the BOM makes Excel read UTF-8 names correctly.
 */
export function toCsv(cols: Col[], rows: Row[]) {
  const cell = (v: string | number | null) => {
    let s = v === null ? '' : String(v)
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [cols.map((c) => c.label), ...rows.map((r) => cols.map((c) => c.val(r)))]
  return '﻿' + lines.map((l) => l.map(cell).join(',')).join('\r\n')
}
