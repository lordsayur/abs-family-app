<script setup lang="ts">
import type { RsvpStatus } from '@abs-family/shared'

const { sessions, create, remove } = useLuckyDraw()
const { members } = useFamilyMembers()
const { events, load: loadEvents } = useEvents()
onMounted(loadEvents)

const name = ref('')
const source = ref<'database' | 'rsvp'>('database')

// source 1: the Family Database, with the same filters (animals never take part)
const rows = computed(() => buildRows(members.value, memberGenerations(members.value)).filter((r) => !r.m.animal))
const filters = reactive<Filters>({ ...emptyFilters(), status: 'alive' })
const generationOptions = computed(() => [...new Set(rows.value.map((r) => r.generation).filter((g): g is number => g !== null))].sort((a, b) => a - b))
const parentOptions = computed(() => rows.value.filter((r) => r.children).map((r) => r.m).sort((a, b) => a.name.localeCompare(b.name)))
const fatherName = (id: string | null) => (id ? members.value.find((m) => m.id === id)?.name ?? null : null)
const fromDatabase = computed(() => applyFilters(rows.value, filters).map((r) => ({ id: r.m.id, name: r.m.name, father: fatherName(r.m.fatherId) })))

// source 2: the replies to an event
const STATUSES: { value: RsvpStatus; label: string }[] = [{ value: 'going', label: 'Going' }, { value: 'maybe', label: 'Maybe' }, { value: 'not_going', label: "Can't make it" }]
const eventId = ref('')
const wanted = ref<RsvpStatus[]>(['going'])
const replies = shallowRef<ReturnType<typeof useRsvps>>()
watch(eventId, (id) => { replies.value = id ? useRsvps(id) : undefined; replies.value?.load() })
const fromRsvp = computed(() => {
  const byId = new Map(members.value.map((m) => [m.id, m]))
  return (replies.value?.rsvps.value ?? []).filter((r) => wanted.value.includes(r.status) && byId.has(r.memberId)).map((r) => ({ id: r.memberId, name: byId.get(r.memberId)!.name, father: fatherName(byId.get(r.memberId)!.fatherId) }))
})

const entrants = computed(() => (source.value === 'database' ? fromDatabase.value : fromRsvp.value))
const sourceLabel = computed(() => (source.value === 'database'
  ? `Family Database${activeFilters(filters) > 1 ? ` (${activeFilters(filters)} filters)` : ''}`
  : `RSVP: ${events.value.find((e) => e.id === eventId.value)?.name ?? ''}`))
const ready = computed(() => name.value.trim() && entrants.value.length)

const start = async () => {
  const id = create(name.value.trim(), sourceLabel.value, entrants.value.map((e) => ({ ...e, absent: false })))
  await navigateTo(`/lucky-draw/${id}`)
}
const del = (id: string, n: string) => { if (confirm(`Delete "${n}"? Its winners are lost too.`)) remove(id) }
</script>

<template>
  <NuxtLink to="/" class="back">← Home</NuxtLink>
  <h2 class="title">🎉 Lucky Draw</h2>

  <ClientOnly>
    <section v-if="sessions.length">
      <h3 class="section-title">Your sessions</h3>
      <p class="hint left">Saved on this device only.</p>
      <ul class="grid">
        <li v-for="s in sessions" :key="s.id" class="card ses">
          <NuxtLink :to="`/lucky-draw/${s.id}`" class="ev">
            <span>{{ s.name }}</span>
            <small>{{ s.picked.length }} drawn of {{ s.entrants.length }} · {{ s.source }}</small>
          </NuxtLink>
          <button class="link" :aria-label="`Delete ${s.name}`" @click="del(s.id, s.name)">Delete</button>
        </li>
      </ul>
    </section>

    <h3 class="section-title">New session</h3>
    <form class="row" @submit.prevent="start">
      <label>Session name<input v-model="name" placeholder="e.g. Eid door prizes" autocomplete="off" maxlength="80"></label>

      <fieldset class="src">
        <legend>Names come from</legend>
        <label class="check"><input v-model="source" type="radio" value="database"> Family Database</label>
        <label class="check"><input v-model="source" type="radio" value="rsvp"> RSVP list of an event</label>
      </fieldset>

      <div v-if="source === 'database'" class="filters flat">
        <label>Status
          <select v-model="filters.status"><option value="">Anyone</option><option value="alive">Alive</option><option value="deceased">Deceased</option></select>
        </label>
        <label>Gender
          <select v-model="filters.gender"><option value="">Anyone</option><option value="male">Male</option><option value="female">Female</option></select>
        </label>
        <label>Generation
          <select v-model="filters.generation"><option value="">Any</option><option v-for="g in generationOptions" :key="g" :value="g">Generation {{ g }}</option></select>
        </label>
        <label>Father or mother
          <select v-model="filters.parent"><option value="">Anyone</option><option v-for="p in parentOptions" :key="p.id" :value="p.id">{{ p.name }}</option></select>
        </label>
        <label v-if="filters.parent">How far down?
          <select v-model.number="filters.depth"><option v-for="[n, label] in DEPTHS" :key="n" :value="n">{{ label }}</option></select>
        </label>
        <div class="field age">
          <span>Age</span>
          <div class="age-row">
            <input v-model.number="filters.ageMin" type="number" min="0" inputmode="numeric" placeholder="From" aria-label="Age from">
            <span>to</span>
            <input v-model.number="filters.ageMax" type="number" min="0" inputmode="numeric" placeholder="To" aria-label="Age to">
          </div>
        </div>
      </div>

      <div v-else class="filters flat">
        <label>Event
          <select v-model="eventId">
            <option value="" disabled>Choose an event</option>
            <option v-for="e in events" :key="e.id" :value="e.id">{{ e.name }} · {{ e.date }}</option>
          </select>
        </label>
        <div class="field">
          <span>Include replies</span>
          <label v-for="s in STATUSES" :key="s.value" class="check"><input v-model="wanted" type="checkbox" :value="s.value"> {{ s.label }}</label>
        </div>
        <p v-if="replies?.error.value" class="hint">{{ replies.error.value }}</p>
        <p v-else-if="replies?.loading.value" class="hint">Loading replies…</p>
      </div>

      <p class="hint">{{ entrants.length }} name{{ entrants.length === 1 ? '' : 's' }} in the jar</p>
      <button class="btn fest" :disabled="!ready">🎉 Create and start</button>
    </form>
  </ClientOnly>
</template>

<style scoped>
.ses { justify-content: space-between; }
.ses .ev { flex: 1; color: inherit; text-decoration: none; }
.src { border: 0; padding: 0; margin: 0; display: grid; gap: 8px; }
.src legend { font-size: .85rem; color: var(--muted); margin-bottom: 6px; padding: 0; }
.flat { padding: 0; }
</style>
