import type { Row } from './familyDatabase'
import { MONTHS } from './familyDatabase'

export interface Bar { label: string; value: number; color?: string }

const count = <T>(xs: T[], key: (x: T) => string | number | null) => {
  const m = new Map<string | number, number>()
  for (const x of xs) { const k = key(x); if (k !== null) m.set(k, (m.get(k) ?? 0) + 1) }
  return m
}
const AGE_GROUPS: [string, number, number][] = [['0–12', 0, 12], ['13–19', 13, 19], ['20–29', 20, 29], ['30–39', 30, 39], ['40–49', 40, 49], ['50–59', 50, 59], ['60+', 60, 999]]

/** Siblings share the same father and mother ids; those with a birth date are ordered oldest first. */
function siblings(rows: Row[]) {
  const fams = new Map<string, string[]>()
  for (const r of rows) if (r.m.birthDate && (r.m.fatherId || r.m.motherId)) {
    const k = `${r.m.fatherId}|${r.m.motherId}`
    fams.set(k, [...(fams.get(k) ?? []), r.m.birthDate])
  }
  const gaps: number[] = []
  const order = [0, 0, 0, 0]
  for (const dates of fams.values()) {
    dates.sort()
    dates.forEach((_, i) => { order[Math.min(i, 3)]!++; if (i) gaps.push((Date.parse(dates[i]!) - Date.parse(dates[i - 1]!)) / (365.25 * 86400000)) })
  }
  const gapBins = [['<1 yr', 0, 1], ['1–2', 1, 2], ['2–3', 2, 3], ['3–5', 3, 5], ['5+', 5, 999]] as const
  return {
    gaps: gapBins.map(([label, lo, hi]) => ({ label, value: gaps.filter((g) => g >= lo && g < hi).length })),
    avgGap: gaps.length ? Math.round((gaps.reduce((a, b) => a + b, 0) / gaps.length) * 10) / 10 : null,
    birthOrder: ['1st born', '2nd born', '3rd born', '4th+ born'].map((label, i) => ({ label, value: order[i]! })),
  }
}

export function statistics(rows: Row[]) {
  const aged = rows.filter((r) => r.age !== null)
  const ages = aged.map((r) => r.age!).sort((a, b) => a - b)
  const gen = [...new Set(rows.map((r) => r.generation).filter((g): g is number => g !== null))].sort((a, b) => a - b)
  const male = rows.filter((r) => r.m.gender === 'male').length
  const female = rows.filter((r) => r.m.gender === 'female').length
  const parents = rows.filter((r) => r.children > 0)
  const bm = count(rows, (r) => r.month)
  return {
    total: rows.length, deceased: rows.filter((r) => r.deceased).length, male, female, unset: rows.length - male - female,
    avgAge: ages.length ? Math.round(ages.reduce((a, b) => a + b, 0) / ages.length) : null,
    medianAge: ages.length ? ages[Math.floor(ages.length / 2)]! : null,
    oldest: aged.reduce<Row | null>((o, r) => (!o || r.age! > o.age! ? r : o), null),
    youngest: aged.reduce<Row | null>((o, r) => (!o || r.age! < o.age! ? r : o), null),
    ageGroups: AGE_GROUPS.map(([label, lo, hi]) => ({ label, value: aged.filter((r) => r.age! >= lo && r.age! <= hi).length })),
    // age pyramid: male vs female per age group
    pyramid: AGE_GROUPS.map(([label, lo, hi]) => {
      const g = aged.filter((r) => r.age! >= lo && r.age! <= hi)
      return { label, male: g.filter((r) => r.m.gender === 'male').length, female: g.filter((r) => r.m.gender === 'female').length }
    }),
    generations: gen.map((g) => ({ label: `Gen ${g}`, male: rows.filter((r) => r.generation === g && r.m.gender === 'male').length, female: rows.filter((r) => r.generation === g && r.m.gender === 'female').length })),
    birthMonths: MONTHS.map((m, i) => ({ label: m.slice(0, 3), value: bm.get(i + 1) ?? 0 })),
    marital: [
      { label: 'Married', value: rows.filter((r) => r.married).length },
      { label: 'Previously married', value: rows.filter((r) => !r.married && r.exSpouses).length },
      { label: 'Single', value: rows.filter((r) => !r.married && !r.exSpouses).length },
    ],
    kids: [0, 1, 2, 3, 4].map((n) => ({ label: n === 4 ? '4+' : String(n), value: rows.filter((r) => (n === 4 ? r.children >= 4 : r.children === n)).length })),
    avgKids: parents.length ? Math.round((parents.reduce((s, r) => s + r.children, 0) / parents.length) * 10) / 10 : null,
    topParents: [...parents].sort((a, b) => b.children - a.children).slice(0, 5).map((r) => ({ label: r.m.name, value: r.children })),
    // how many of the known birthdays are in each decade of birth year
    decades: [...count(rows, (r) => (r.m.birthDate ? Math.floor(Number(r.m.birthDate.slice(0, 4)) / 10) * 10 : null))].sort((a, b) => Number(a[0]) - Number(b[0])).map(([d, v]) => ({ label: `${d}s`, value: v })),
    completeness: ['Name', 'Gender', 'Birthday', 'Position'].map((f) => ({ label: f, value: rows.length - rows.filter((r) => r.missing.includes(f)).length })),
    ...siblings(rows),
    // birthdays per calendar day: heat[month][day]
    heat: MONTHS.map((_, mo) => Array.from({ length: 31 }, (_, d) => rows.filter((r) => r.m.birthDate?.slice(5) === `${String(mo + 1).padStart(2, '0')}-${String(d + 1).padStart(2, '0')}`).length)),
    // cumulative members by birth year
    growth: (() => {
      const by = [...count(rows, (r) => (r.m.birthDate ? Number(r.m.birthDate.slice(0, 4)) : null))].sort((a, b) => Number(a[0]) - Number(b[0]))
      let n = 0
      return by.map(([y, v]) => ({ year: Number(y), total: (n += v) }))
    })(),
    // deceased members with both dates
    lifespan: (() => {
      const d = rows.filter((r) => r.ageAtDeath !== null)
      const longest = d.reduce<Row | null>((o, r) => (!o || r.ageAtDeath! > o.ageAtDeath! ? r : o), null)
      return {
        known: d.length,
        avg: d.length ? Math.round(d.reduce((a, r) => a + r.ageAtDeath!, 0) / d.length) : null,
        longest,
        bars: [['<40', 0, 39], ['40–59', 40, 59], ['60–69', 60, 69], ['70–79', 70, 79], ['80+', 80, 999]].map(([label, lo, hi]) => ({ label: label as string, value: d.filter((r) => r.ageAtDeath! >= (lo as number) && r.ageAtDeath! <= (hi as number)).length })),
      }
    })(),
    withPhoto: rows.filter((r) => r.m.imageUrl).length,
  }
}
