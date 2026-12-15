import type { FamilyMember } from '@abs-family/shared'

export interface Birthday { member: FamilyMember; daysAway: number; turning: number; on: Date }

const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

/** Birthdays today (daysAway 0) and in the next `within` days, soonest first. Feb 29 is celebrated on Feb 28 in other years. */
export const birthdays = (members: FamilyMember[], within = 30, today = new Date()): Birthday[] => {
  const t = midnight(today)
  const out: Birthday[] = []
  for (const member of members) {
    if (!member.birthDate || member.deceased) continue
    const [y, mo, d] = member.birthDate.split('-').map(Number) as [number, number, number]
    for (const year of [t.getFullYear(), t.getFullYear() + 1]) {
      const leap = new Date(year, 1, 29).getMonth() === 1
      const on = new Date(year, mo - 1, mo === 2 && d === 29 && !leap ? 28 : d)
      const daysAway = Math.round((on.getTime() - t.getTime()) / 86400000)
      if (daysAway < 0) continue
      if (daysAway <= within && year > y) out.push({ member, daysAway, turning: year - y, on })
      break
    }
  }
  return out.sort((a, b) => a.daysAway - b.daysAway || a.member.name.localeCompare(b.member.name))
}
