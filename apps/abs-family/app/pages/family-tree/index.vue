<script setup lang="ts">
const { members, status, pending, syncNow, get, update, addSpouse, addChildren } = useFamilyMembers()
const STATUS_LABEL: Record<string, string> = { local: 'Local only', signedout: 'Not signed in', pending: 'Waiting to upload', syncing: 'Syncing…', synced: 'Synced', offline: 'Offline', error: 'Sync error' }
// pending edits are always shown, so "Synced" really means everything is uploaded
const statusText = computed(() => {
  const base = STATUS_LABEL[status.value]
  if (!pending.value || status.value === 'syncing') return base
  return status.value === 'pending' ? `${pending.value} to upload` : `${base} · ${pending.value} to upload`
})
const layout = computed(() => layoutTree(members.value, ROOT_ID))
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
        :class="{ root: p.member.id === ROOT_ID || p.member.spouseIds.includes(ROOT_ID), ex: p.ex }"
        :style="{ left: `${p.x}px`, top: `${p.y}px`, width: `${NODE_W}px`, height: `${NODE_H}px` }"
      >
        <input v-if="editingId === p.member.id" v-model="draft" v-focus maxlength="60" @keydown.enter="commit" @blur="commit">
        <span v-else>{{ p.member.name }}</span>
        <span v-if="isIncomplete(p.member)" class="warn" title="Details incomplete" role="img" aria-label="Details incomplete">!</span>
        <button v-if="p.childBtn" class="mini mini-child" data-add="child" aria-label="Add child">+</button>
        <button v-if="p.addSpouse" class="mini" :class="`mini-spouse-${p.addSpouse}`" data-add="spouse" aria-label="Add spouse">+</button>
      </div>
    </div>
  </div>
  <NuxtLink to="/" class="icon-btn tree-btn tree-back" aria-label="Back">←</NuxtLink>
  <span class="tree-status" :class="status">{{ statusText }}</span>
  <button class="icon-btn tree-btn tree-sync" aria-label="Sync now" :disabled="status === 'syncing'" @click="syncNow()">⟳</button>
  <button class="icon-btn tree-btn tree-center" aria-label="Centre on root" @click="recenter">◎</button>
</template>
