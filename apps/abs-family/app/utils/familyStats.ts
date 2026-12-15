import type { FamilyMember } from '@abs-family/shared'

export interface Tally { total: number; male: number; female: number }
const tally = (ms: FamilyMember[]): Tally => ({ total: ms.length, male: ms.filter((m) => m.gender === 'male').length, female: ms.filter((m) => m.gender === 'female').length })

/** Children and grandchildren of the root couple (the grandparents); the root is the father, so his id covers both parents. */
export function familyStats(members: FamilyMember[], rootId: string) {
  const kids = members.filter((m) => m.fatherId === rootId || m.motherId === rootId)
  const ids = new Set(kids.map((k) => k.id))
  const grandkids = members.filter((m) => (m.fatherId && ids.has(m.fatherId)) || (m.motherId && ids.has(m.motherId)))
  return { members: members.length, children: tally(kids), grandchildren: tally(grandkids) }
}
