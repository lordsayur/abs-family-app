// run: node --experimental-strip-types utils/familyLayout.check.ts  (Nuxt auto-imports are stubbed as globals)
import assert from 'node:assert/strict'
const g = globalThis as any
g.ROOT_ID = 'r'
g.canAddSpouse = () => false
const { layoutTree, memberGenerations } = await import('./familyLayout.ts')

const mk = (id: string, rel: any = {}) => ({ id, name: id, gender: null, birthDate: null, position: null, imageUrl: null, deceased: false, deathDate: null, animal: false, animalType: null, fatherId: null, motherId: null, spouseIds: [], exSpouseIds: [], updatedAt: '', deletedAt: null, ...rel })
// r+w have kids a..e (positions 5..1); a has kids a1,a2
const kids = ['a', 'b', 'c', 'd', 'e'].map((id, i) => mk(id, { fatherId: 'r', motherId: 'w', position: 5 - i }))
const fam = [mk('r', { spouseIds: ['w'] }), mk('w', { spouseIds: ['r'] }), ...kids, mk('a1', { fatherId: 'a' }), mk('a2', { fatherId: 'a' })]
const ids = (l: any) => l.placed.map((p: any) => p.member.id).sort().join()
const chip = (l: any, id: string) => l.chips.find((c: any) => c.id === id)

const full = layoutTree(fam, 'r')
assert.equal(full.placed.length, 9)
assert.equal(chip(full, 'r').hidden, 0)

const limited = layoutTree(fam, 'r', { limit: 3 })
assert.equal(chip(limited, 'r').hidden, 2)
assert.ok(['e', 'd', 'c'].every((id) => ids(limited).includes(id)) && !ids(limited).includes('a,')) // lowest positions kept
assert.equal(layoutTree(fam, 'r', { limit: 3, showAll: new Set(['r']) }).placed.length, 9)

const folded = layoutTree(fam, 'r', { folded: new Set(['r']) })
assert.equal(ids(folded), 'r,w')
assert.equal(chip(folded, 'r').hidden, 5)

const focus = layoutTree(fam, 'r', { focusId: 'a', depth: 1, focusGen: 2 })
assert.equal(ids(focus), 'a,a1,a2')
assert.deepEqual(focus.gens.map((x: any) => x.n), [2, 3])
const cut = layoutTree(fam, 'r', { focusId: 'r', depth: 1 })
assert.equal(ids(cut), 'a,b,c,d,e,r,w')
assert.equal(chip(cut, 'a').locked, true)
assert.equal(memberGenerations(fam).get('a1'), 3)
console.log('layout checks ok')
