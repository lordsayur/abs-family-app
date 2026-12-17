<script setup lang="ts">
import { ANIMAL_TYPES } from '@abs-family/shared'
const { members, status, pending, syncNow, get, update, addSpouse, addChildren } = useFamilyMembers()
// auto-sync is off on every visit; while on, sync every 5s (skipped if a sync is already running)
const auto = ref(false)
let timer: ReturnType<typeof setInterval> | undefined
watch(auto, (on) => {
  clearInterval(timer)
  if (on) timer = setInterval(() => { if (status.value !== 'syncing') syncNow() }, 5000)
})
onBeforeUnmount(() => clearInterval(timer))
const generations = computed(() => memberGenerations(members.value))
const rows = computed(() => buildRows(members.value, generations.value))

// folds, child limit and focus are remembered on this device
const VIEW_KEY = 'abs-family:tree-view:v1'
const saved = reactive({ folded: [] as string[], showAll: [] as string[], limit: 0, hideAnimals: false, focusId: '', depth: 0 })
if (import.meta.client) {
  try { Object.assign(saved, JSON.parse(localStorage.getItem(VIEW_KEY) ?? '{}')) } catch { /* keep defaults */ }
  const f = useRoute().query.focus
  if (typeof f === 'string') Object.assign(saved, { focusId: f, depth: 0 })
}
watch(saved, (v) => localStorage.setItem(VIEW_KEY, JSON.stringify(v)), { deep: true })

const layout = computed(() => layoutTree(saved.hideAnimals ? members.value.filter((m) => !m.animal) : members.value, ROOT_ID, {
  folded: new Set(saved.folded), showAll: new Set(saved.showAll), limit: saved.limit,
  focusId: saved.focusId, depth: saved.depth, focusGen: generations.value.get(saved.focusId),
}))
const parentOptions = computed(() => rows.value.filter((r) => r.children).map((r) => r.m).sort((a, b) => a.name.localeCompare(b.name)))
const toggleFold = (id: string, hidden: number) => {
  saved.folded = saved.folded.filter((x) => x !== id)
  if (hidden) saved.showAll = [...saved.showAll, id]
  else saved.folded = [...saved.folded, id]
}

const q = ref('')
const hit = ref('')
const matches = computed(() => {
  const t = q.value.trim().toLowerCase()
  return t ? members.value.filter((m) => m.name.toLowerCase().includes(t)).slice(0, 6) : []
})
const nameOf = (id: string | null) => members.value.find((m) => m.id === id)?.name
// show the member: leave a focus that excludes them, unfold their ancestors, then pan to their card
const reveal = async (id: string) => {
  const byId = new Map(members.value.map((m) => [m.id, m]))
  const start = byId.get(id)
  if (!start) return
  q.value = ''
  const mine = [start, ...start.spouseIds.map((s) => byId.get(s)!).filter(Boolean)]
  const inFocus = saved.focusId && (() => {
    const line = descendants(rows.value, saved.focusId, saved.depth)
    return mine.some((m) => m.id === saved.focusId || line.has(m.id) || byId.get(saved.focusId)?.spouseIds.includes(m.id))
  })()
  if (saved.focusId && !inFocus) saved.focusId = ''
  const up = new Set<string>()
  for (let todo = [...mine]; todo.length;) {
    const m = todo.pop()!
    if (up.has(m.id)) continue
    up.add(m.id)
    todo.push(...[m.fatherId, m.motherId, ...m.spouseIds, ...m.exSpouseIds].map((x) => byId.get(x ?? '')).filter((x): x is NonNullable<typeof x> => !!x))
  }
  saved.folded = saved.folded.filter((x) => !up.has(x))
  saved.showAll = [...new Set([...saved.showAll, ...up])]
  await nextTick()
  const p = layout.value.placed.find((x) => x.member.id === id)
  if (!p) return
  const r = stage.value!.getBoundingClientRect()
  view.x = r.width / 2 - (p.x + NODE_W / 2) * view.k
  view.y = r.height / 2 - (p.y + NODE_H / 2) * view.k
  hit.value = id
  setTimeout(() => { if (hit.value === id) hit.value = '' }, 2500)
}
const editingId = ref<string>()
const draft = ref('')
const vFocus = { mounted: (el: HTMLInputElement) => { el.focus(); el.select() } }
const startEdit = (id: string, name: string) => { editingId.value = id; draft.value = name }
const commit = () => {
  const id = editingId.value
  editingId.value = undefined
  if (id && draft.value.trim()) update(id, { name: draft.value.trim() })
}

const MIN_K = 0.2
const MAX_K = 2
const view = reactive({ x: 0, y: 0, k: 1 })
const stage = ref<HTMLElement>()
const pointers = new Map<number, { x: number; y: number }>()
const last = { dist: 0 }
let tap: { x: number; y: number; target: HTMLElement } | null = null

const recenter = () => {
  const r = stage.value!.getBoundingClientRect()
  view.k = Math.min(1, r.width / 460)
  const c = layout.value.center
  view.x = r.width / 2 - c.x * view.k
  view.y = r.height * 0.35 - c.y * view.k
}

// keyboard: arrows pan (Shift = faster), +/- zoom about the centre, 0 recentres
const onKey = (e: KeyboardEvent) => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return
  const step = e.shiftKey ? 180 : 60
  const r = stage.value!.getBoundingClientRect()
  const zoom = (f: number) => zoomAt(r.width / 2, r.height / 2, view.k * f)
  const keys: Record<string, () => void> = {
    ArrowLeft: () => { view.x += step }, // the camera moves left, so the tree shifts right
    ArrowRight: () => { view.x -= step },
    ArrowUp: () => { view.y += step },
    ArrowDown: () => { view.y -= step },
    '+': () => zoom(1.2), '=': () => zoom(1.2),
    '-': () => zoom(1 / 1.2), _: () => zoom(1 / 1.2),
    0: recenter,
  }
  const run = keys[e.key]
  if (run) { e.preventDefault(); run() }
}
watch(() => [saved.focusId, saved.depth], () => nextTick(recenter))
onMounted(() => { recenter(); window.addEventListener('keydown', onKey) })
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

// zoom keeping the screen point (px, py) fixed
const zoomAt = (px: number, py: number, k: number) => {
  k = Math.min(MAX_K, Math.max(MIN_K, k))
  view.x = px - ((px - view.x) / view.k) * k
  view.y = py - ((py - view.y) / view.k) * k
  view.k = k
}
const local = (e: { clientX: number; clientY: number }) => {
  const r = stage.value!.getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}
const pinchDist = () => {
  const [a, b] = [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }]
  return Math.hypot(a.x - b.x, a.y - b.y)
}

const onTap = async (t: HTMLElement) => {
  const id = t.closest<HTMLElement>('[data-id]')?.dataset.id
  if (!id) return
  const fold = t.closest<HTMLElement>('[data-fold]')
  if (fold) return fold.hasAttribute('disabled') ? undefined : toggleFold(id, Number(fold.dataset.fold))
  const add = t.closest<HTMLElement>('[data-add]')?.dataset.add
  if (add === 'child') {
    const [c] = await addChildren(id, [{ name: 'New child', gender: null, birthDate: null, position: null }])
    startEdit(c!.id, c!.name)
  } else if (add === 'spouse') {
    const owner = t.closest<HTMLElement>('[data-id]')!.dataset.owner!
    const s = await addSpouse(owner, { name: 'New spouse', gender: null, birthDate: null, position: null }) // gender is forced to the opposite
    startEdit(s.id, s.name)
  } else if (editingId.value !== id) {
    navigateTo(`/family-tree/${id}`)
  }
}

const down = (e: PointerEvent) => {
  if ((e.target as HTMLElement).closest('input')) return // let the name editor behave normally
  tap = pointers.size === 0 ? { x: e.clientX, y: e.clientY, target: e.target as HTMLElement } : null
  stage.value!.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pointers.size === 2) last.dist = pinchDist()
}
const move = (e: PointerEvent) => {
  const p = pointers.get(e.pointerId)
  if (!p) return
  if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 6) tap = null
  if (pointers.size === 1) {
    view.x += e.clientX - p.x
    view.y += e.clientY - p.y
    p.x = e.clientX; p.y = e.clientY
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }]
    p.x = e.clientX; p.y = e.clientY
    const d = pinchDist()
    const mid = local({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 })
    if (last.dist) zoomAt(mid.x, mid.y, view.k * (d / last.dist))
    last.dist = d
  }
}
const up = (e: PointerEvent) => {
  pointers.delete(e.pointerId)
  last.dist = 0
  if (tap && e.type === 'pointerup') onTap(tap.target)
  tap = null
}
const wheel = (e: WheelEvent) => {
  const { x, y } = local(e)
  zoomAt(x, y, view.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)))
}
</script>

<template>
  <div
    ref="stage"
    class="tree-stage"
    :style="{ backgroundSize: `${24 * view.k}px ${24 * view.k}px`, backgroundPosition: `${view.x}px ${view.y}px` }"
    @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @wheel.prevent="wheel"
  >
    <div class="tree-world" :style="{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }">
      <div v-for="g in layout.gens" :key="g.y" class="gen" :style="{ left: `${layout.minX - 72}px`, top: `${g.y}px`, height: `${NODE_H}px` }">Gen {{ g.n }}</div>
      <svg class="tree-edges"><path v-for="(e, i) in layout.edges" :key="i" :d="e.d" :class="{ ex: e.ex }" /></svg>
      <div
        v-for="p in layout.placed" :key="p.member.id" class="node" :data-id="p.member.id" :data-owner="p.ownerId"
        :class="{ root: p.member.id === ROOT_ID || p.member.spouseIds.includes(ROOT_ID), ex: p.ex, hit: p.member.id === hit }"
        :style="{ left: `${p.x}px`, top: `${p.y}px`, width: `${NODE_W}px`, height: `${NODE_H}px` }"
      >
        <MemberAvatar :member="p.member" />
        <input v-if="editingId === p.member.id" v-model="draft" v-focus maxlength="60" @keydown.enter="commit" @blur="commit">
        <span v-else>{{ p.member.name }}</span>
        <span v-if="p.member.animal" class="pet" :title="p.member.animalType ?? 'Animal'" role="img" :aria-label="p.member.animalType ?? 'Animal'">{{ ANIMAL_TYPES[p.member.animalType ?? ''] ?? '🐾' }}</span>
        <span v-if="isIncomplete(p.member)" class="warn" title="Details incomplete" role="img" aria-label="Details incomplete">!</span>
        <button v-if="p.childBtn" class="mini mini-child" data-add="child" aria-label="Add child">+</button>
        <button v-if="p.addSpouse" class="mini" :class="`mini-spouse-${p.addSpouse}`" data-add="spouse" aria-label="Add spouse">+</button>
      </div>
      <button
        v-for="c in layout.chips" :key="c.id" class="fold" :data-id="c.id" :data-fold="c.hidden" :disabled="c.locked"
        :style="{ left: `${c.x}px`, top: `${c.y}px` }" :aria-label="c.hidden ? `Show ${c.hidden} hidden children` : 'Hide children'"
      >{{ c.hidden ? `▸ +${c.hidden}` : '▾' }}</button>
    </div>
  </div>
  <div class="tree-bar">
    <div class="tree-search">
      <input v-model="q" type="search" placeholder="Search member…" aria-label="Search member" @keydown.enter="matches[0] && reveal(matches[0].id)">
      <ul v-if="matches.length">
        <li v-for="m in matches" :key="m.id"><button @click="reveal(m.id)">{{ m.name }}<small v-if="nameOf(m.fatherId)"> · {{ nameOf(m.fatherId) }}</small></button></li>
      </ul>
    </div>
    <details>
      <summary>View{{ saved.focusId || saved.limit || saved.hideAnimals ? ' •' : '' }}</summary>
      <div class="tree-opts">
        <label>Show family of
          <select v-model="saved.focusId"><option value="">Whole family</option><option v-for="m in parentOptions" :key="m.id" :value="m.id">{{ m.name }}</option></select>
        </label>
        <label v-if="saved.focusId">Down to
          <select v-model.number="saved.depth"><option v-for="[n, label] in DEPTHS" :key="n" :value="n">{{ label }}</option></select>
        </label>
        <label class="check"><input v-model.number="saved.limit" type="checkbox" :true-value="3" :false-value="0"> Max 3 children per couple</label>
        <label class="check"><input v-model="saved.hideAnimals" type="checkbox"> Hide animals</label>
        <button v-if="saved.folded.length || saved.showAll.length" class="btn small" @click="saved.folded = []; saved.showAll = []">Reset folds</button>
      </div>
    </details>
  </div>
  <NuxtLink to="/" class="icon-btn tree-btn tree-back" aria-label="Back">←</NuxtLink>
  <span class="tree-status" :class="status">{{ syncLabel(status, pending) }}</span>
  <button class="icon-btn tree-btn tree-sync" aria-label="Sync now" :disabled="status === 'syncing'" @click="syncNow()">⟳</button>
  <button class="icon-btn tree-btn tree-auto" :class="{ on: auto }" :aria-pressed="auto" :aria-label="auto ? 'Turn off auto sync' : 'Turn on auto sync (every 5s)'" title="Auto sync every 5s" @click="auto = !auto">⏱</button>
  <button class="icon-btn tree-btn tree-center" aria-label="Centre on root" @click="recenter">◎</button>
</template>
