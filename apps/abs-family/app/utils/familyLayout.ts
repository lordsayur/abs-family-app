import type { FamilyMember } from '@abs-family/shared'

export const NODE_W = 140
export const NODE_H = 56
const COUPLE_GAP = 12
const SIB_GAP = 24
const LEVEL_GAP = 72

export interface Placed {
  member: FamilyMember
  x: number
  y: number
  /** the family member the row is built around (spouses hang off them) */
  ownerId: string
  /** only mothers get the add-child shortcut */
  childBtn: boolean
  /** ended marriage with the row's owner */
  ex: boolean
  /** this card's outer edge gets the "add spouse" button (for the owner) */
  addSpouse?: 'left' | 'right'
}

interface Kid { unit: Unit; ax: number; atBottom: boolean }
interface Unit { owner: FamilyMember; ms: FamilyMember[]; ownerIdx: number; kids: Kid[]; w: number; unitW: number; hidden: number; locked: boolean }

export interface LayoutOpts {
  /** owner ids whose children are all hidden */
  folded?: Set<string>
  /** owner ids exempt from `limit` */
  showAll?: Set<string>
  /** show only the first N children of each couple (0 = no limit) */
  limit?: number
  /** draw only this member's family, starting from them instead of the topmost ancestor */
  focusId?: string
  /** generations below the focus member to draw (0 = all) */
  depth?: number
  /** generation number of the focus member, for the row labels */
  focusGen?: number
}

/** Fold/unfold chip drawn under a couple; `hidden` children are not drawn, `locked` = cut by the focus depth. */
export interface Chip { x: number; y: number; id: string; hidden: number; locked: boolean }

// x of the gap between cards g and g+1, relative to the row's left edge
const gapX = (g: number) => (g + 1) * NODE_W + g * COUPLE_GAP + COUPLE_GAP / 2
const pos = (k: Kid) => k.unit.owner.position ?? Number.MAX_SAFE_INTEGER
const kidsWidth = (kids: Kid[]) => kids.reduce((s, k) => s + k.unit.w, 0) + Math.max(0, kids.length - 1) * SIB_GAP

/**
 * Lays out the root couple's whole tree (ancestors above, descendants below); `center` is the root couple's midpoint.
 * A member's row is [...even-numbered spouses, member, ...odd-numbered spouses] so the first two marriages sit adjacent;
 * children hang from the gap next to the spouse they were had with.
 */
export function layoutTree(members: FamilyMember[], rootId: string, opts: LayoutOpts = {}) {
  const byId = new Map(members.map((m) => [m.id, m]))
  const root = byId.get(rootId)
  const placed: Placed[] = []
  const edges: { d: string; ex?: boolean }[] = []
  const chips: Chip[] = []
  if (!root) return { placed, edges, chips, gens: [], minX: 0, center: { x: 0, y: NODE_H / 2 } }

  const focus = opts.focusId ? byId.get(opts.focusId) : undefined
  const seen = new Set<string>()
  const build = (m: FamilyMember, level = 0): Unit => {
    const sps = [...m.spouseIds, ...m.exSpouseIds].map((id) => byId.get(id)).filter((s): s is FamilyMember => !!s && !seen.has(s.id))
    const left = sps.filter((_, i) => i % 2 === 1).reverse()
    const ms = [...left, m, ...sps.filter((_, i) => i % 2 === 0)]
    const ownerIdx = left.length
    ms.forEach((x) => seen.add(x.id))
    const idx = new Map(ms.map((x, i) => [x.id, i]))
    const all = members.filter((c) => !seen.has(c.id) && ((c.fatherId && idx.has(c.fatherId)) || (c.motherId && idx.has(c.motherId))))
    const locked = !!focus && !!opts.depth && level >= opts.depth
    const keep = locked || opts.folded?.has(m.id)
      ? 0
      : opts.limit && !opts.showAll?.has(m.id) ? opts.limit : all.length
    const shown = keep >= all.length ? all : [...all].sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity)).slice(0, keep)
    const kids = shown
      .map((c): Kid => {
        const si = [c.fatherId, c.motherId].map((p) => (p ? idx.get(p) : undefined)).find((i) => i !== undefined && i !== ownerIdx)
        return si === undefined
          ? { unit: build(c, level + 1), ax: ownerIdx * (NODE_W + COUPLE_GAP) + NODE_W / 2, atBottom: true }
          : { unit: build(c, level + 1), ax: gapX(si > ownerIdx ? si - 1 : si), atBottom: false }
      })
      .sort((a, b) => pos(a) - pos(b) || a.ax - b.ax) // by position, unnumbered last
    const unitW = ms.length * NODE_W + (ms.length - 1) * COUPLE_GAP
    return { owner: m, ms, ownerIdx, kids, unitW, w: Math.max(unitW, kidsWidth(kids)), hidden: all.length - shown.length, locked: locked && all.length > 0 }
  }

  const place = (u: Unit, left: number, depth: number) => {
    const y = depth * (NODE_H + LEVEL_GAP)
    const x0 = left + (u.w - u.unitW) / 2
    const side = (u.owner.spouseIds.length + u.owner.exSpouseIds.length) % 2 === 0 ? 'right' : 'left'
    u.ms.forEach((member, i) => {
      const owner = i === u.ownerIdx
      placed.push({
        member, x: x0 + i * (NODE_W + COUPLE_GAP), y, ownerId: u.owner.id,
        childBtn: member.gender === 'female', // children are added from the mother, so the father is never ambiguous
        ex: u.owner.exSpouseIds.includes(member.id),
        addSpouse: !canAddSpouse(u.owner) ? undefined : side === 'right' ? (i === u.ms.length - 1 ? 'right' : undefined) : (i === 0 ? 'left' : undefined),
      })
      if (i < u.ms.length - 1) {
        const spouse = u.ms[i < u.ownerIdx ? i : i + 1]! // the card farther from the owner owns this gap
        edges.push({ d: `M${x0 + gapX(i) - COUPLE_GAP / 2} ${y + NODE_H / 2}h${COUPLE_GAP}`, ex: u.owner.exSpouseIds.includes(spouse.id) })
      }
    })
    if (u.kids.length || u.hidden) chips.push({ x: x0 + u.unitW - 46, y: y + NODE_H - 10, id: u.owner.id, hidden: u.hidden, locked: u.locked })
    const midY = y + NODE_H + LEVEL_GAP / 2
    let x = left + (u.w - kidsWidth(u.kids)) / 2
    for (const k of u.kids) {
      const ay = y + (k.atBottom ? NODE_H : NODE_H / 2)
      edges.push({ d: `M${x0 + k.ax} ${ay}V${midY}H${x + k.unit.w / 2}V${y + NODE_H + LEVEL_GAP}` })
      place(k.unit, x, depth + 1)
      x += k.unit.w + SIB_GAP
    }
  }

  // start from the topmost known ancestor so added parents appear above the root couple
  let top = focus ?? root
  if (!focus) for (let g = byId.get(top.fatherId ?? top.motherId ?? ''); g; g = byId.get(g.fatherId ?? g.motherId ?? '')) top = g

  const tree = build(top)
  place(tree, -tree.w / 2, 0)

  // Parents of the root couple's married-in spouses: direct ancestors only (no siblings), drawn above that spouse
  interface Ped { w: number; ms: FamilyMember[]; unitW: number; subs: (Ped | null)[] }
  const ped = (p: FamilyMember): Ped | null => {
    const ms = [p.fatherId, p.motherId].map((id) => (id ? byId.get(id) : undefined)).filter((x): x is FamilyMember => !!x && !seen.has(x.id))
    if (!ms.length) return null
    ms.forEach((x) => seen.add(x.id))
    const subs = ms.map(ped)
    const unitW = ms.length * NODE_W + (ms.length - 1) * COUPLE_GAP
    return { w: Math.max(unitW, pedRowWidth(subs)), ms, unitW, subs }
  }
  const pedRowWidth = (subs: (Ped | null)[]) => {
    const real = subs.filter((x): x is Ped => !!x)
    return real.reduce((s, x) => s + x.w, 0) + Math.max(0, real.length - 1) * SIB_GAP
  }
  const placePed = (p: Ped, left: number, depth: number, targetCx: number, out: Placed[], oe: typeof edges) => {
    const y = depth * (NODE_H + LEVEL_GAP)
    const cx = left + p.w / 2
    const x0 = cx - p.unitW / 2
    p.ms.forEach((member, i) =>
      out.push({ member, x: x0 + i * (NODE_W + COUPLE_GAP), y, ownerId: p.ms[0]!.id, childBtn: false, ex: false }))
    const couple = p.ms.length > 1
    if (couple) oe.push({ d: `M${x0 + NODE_W} ${y + NODE_H / 2}h${COUPLE_GAP}`, ex: p.ms[0]!.exSpouseIds.includes(p.ms[1]!.id) })
    const ax = couple ? x0 + NODE_W + COUPLE_GAP / 2 : cx
    oe.push({ d: `M${ax} ${y + (couple ? NODE_H / 2 : NODE_H)}V${y + NODE_H + LEVEL_GAP / 2}H${targetCx}V${y + NODE_H + LEVEL_GAP}` })
    let x = left + (p.w - pedRowWidth(p.subs)) / 2
    p.subs.forEach((sub, i) => {
      if (!sub) return
      placePed(sub, x, depth - 1, x0 + i * (NODE_W + COUPLE_GAP) + NODE_W / 2, out, oe)
      x += sub.w + SIB_GAP
    })
  }

  const row = focus ? [] : placed.filter((p) => p.ownerId === rootId) // a focused view has no in-law ancestors
  const rootIdx = row.findIndex((p) => p.member.id === rootId)
  row
    .map((p, i) => ({ p, i }))
    .filter(({ i }) => i !== rootIdx)
    .sort((a, b) => Math.abs(a.i - rootIdx) - Math.abs(b.i - rootIdx)) // nearest first, so farther ones shift outward
    .forEach(({ p, i }) => {
      const pd = ped(p.member)
      if (!pd) return
      const cardCx = p.x + NODE_W / 2
      const depth = p.y / (NODE_H + LEVEL_GAP) - 1
      const left = cardCx - pd.w / 2
      const dry: Placed[] = []
      placePed(pd, left, depth, cardCx, dry, [])
      // slide it outward until it clears everything already drawn on the same levels
      let shift = 0
      for (const y of new Set(dry.map((d) => d.y))) {
        const have = placed.filter((q) => q.y === y)
        const mine = dry.filter((d) => d.y === y)
        if (!have.length) continue
        shift = i > rootIdx
          ? Math.max(shift, Math.max(...have.map((q) => q.x + NODE_W)) + SIB_GAP - Math.min(...mine.map((d) => d.x)))
          : Math.min(shift, Math.min(...have.map((q) => q.x)) - SIB_GAP - Math.max(...mine.map((d) => d.x + NODE_W)))
      }
      placePed(pd, left + shift, depth, cardCx, placed, edges)
    })
  const anchor = focus ?? root
  const rootPlaced = placed.filter((p) => p.member.id === anchor.id || p.member.id === (anchor.spouseIds[0] ?? anchor.exSpouseIds[0]))
  const cx = rootPlaced.reduce((s, p) => s + p.x + NODE_W / 2, 0) / rootPlaced.length
  // generation rows: the root couple is generation 1, their parents 0, children 2, and so on
  const rootY = rootPlaced[0]!.y
  const gens = [...new Set(placed.map((p) => p.y))].sort((a, b) => a - b).map((y) => ({ y, n: Math.round((y - rootY) / (NODE_H + LEVEL_GAP)) + (focus ? opts.focusGen ?? 1 : 1) }))
  return { placed, edges, chips, gens, minX: Math.min(...placed.map((p) => p.x)), center: { x: cx, y: rootY + NODE_H / 2 } }
}

/** member id → generation number, as labelled on the full tree */
export function memberGenerations(members: FamilyMember[]) {
  const l = layoutTree(members, ROOT_ID)
  const byY = new Map(l.gens.map((g) => [g.y, g.n]))
  return new Map(l.placed.map((p) => [p.member.id, byY.get(p.y)!]))
}
