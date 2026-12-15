<script setup lang="ts">
const { members, status, pending } = useFamilyMembers()

// generation numbers come from the tree layout, so they always match the Family Tree labels
const generations = computed(() => memberGenerations(members.value))
const rows = computed(() => buildRows(members.value, generations.value))

const filters = reactive(emptyFilters())
const month = Number(useRoute().query.month) // from the home page shortcut
if (Number.isInteger(month) && month >= 1 && month <= 12) filters.month = month
const clearFilters = () => Object.assign(filters, emptyFilters())
const active = computed(() => activeFilters(filters))
const generationOptions = computed(() => [...new Set(rows.value.map((r) => r.generation).filter((g): g is number => g !== null))].sort((a, b) => a - b))

// anyone who has children can be picked as the father/mother
const parentOptions = computed(() => rows.value.filter((r) => r.children).map((r) => r.m).sort((a, b) => a.name.localeCompare(b.name)))

// chosen columns are remembered on this device
const COLS_KEY = 'abs-family:db-columns:v1'
const visible = ref<string[]>(COLUMNS.filter((c) => c.on).map((c) => c.key))
if (import.meta.client) {
  try {
    const saved = JSON.parse(localStorage.getItem(COLS_KEY) ?? 'null')
    if (Array.isArray(saved) && saved.some((k) => COLUMNS.some((c) => c.key === k))) visible.value = saved
  } catch { /* keep defaults */ }
}
watch(visible, (v) => localStorage.setItem(COLS_KEY, JSON.stringify(v)))
const cols = computed(() => COLUMNS.filter((c) => visible.value.includes(c.key)))
const toggleCol = (key: string, on: boolean) => { visible.value = on ? [...visible.value, key] : visible.value.filter((k) => k !== key) }
const resetCols = () => { visible.value = COLUMNS.filter((c) => c.on).map((c) => c.key) }

const sort = reactive<{ key: string; dir: 1 | -1 }>({ key: 'name', dir: 1 })
const sortBy = (key: string) => { sort.dir = sort.key === key && sort.dir === 1 ? -1 : 1; sort.key = key }
const shown = computed(() => sortRows(applyFilters(rows.value, filters), COLUMNS.find((c) => c.key === sort.key) ?? COLUMNS[1]!, sort.dir))

const ageChip = (lo: number | null, hi: number | null) => { filters.ageMin = lo; filters.ageMax = hi }
const cell = (c: Col, r: Row) => (c.show ? c.show(r) : (c.val(r) ?? '')) || '—'

// the file has exactly the columns, order and rows currently on screen
const exportCsv = () => {
  const url = URL.createObjectURL(new Blob([toCsv(cols.value, shown.value)], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `abs-family-${new Date().toISOString().slice(0, 10)}.csv` })
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <NuxtLink to="/" class="back">← Home</NuxtLink>
  <h2 class="title">Family Database</h2>

  <details class="panel" open>
    <summary>Filters <span v-if="active" class="badge">{{ active }}</span></summary>
    <div class="filters">
      <label>Name<input v-model="filters.q" type="search" placeholder="Search by name" autocomplete="off"></label>
      <label>Status
        <select v-model="filters.status"><option value="">Anyone</option><option value="alive">Alive</option><option value="deceased">Deceased</option></select>
      </label>
      <label>Gender
        <select v-model="filters.gender">
          <option value="">Anyone</option><option value="male">Male</option><option value="female">Female</option><option value="none">Not set</option>
        </select>
      </label>
      <label>Birthday month
        <select v-model="filters.month">
          <option value="">Any month</option>
          <option v-for="(name, i) in MONTHS" :key="name" :value="i + 1">{{ name }}</option>
          <option value="none">No birthday set</option>
        </select>
      </label>
      <label>Married?
        <select v-model="filters.marital">
          <option value="">Either</option><option value="married">Married</option><option value="single">Not married</option><option value="former">Was married before</option>
        </select>
      </label>
      <label>Generation
        <select v-model="filters.generation">
          <option value="">Any</option>
          <option v-for="g in generationOptions" :key="g" :value="g">Generation {{ g }}</option>
        </select>
      </label>
      <label>Father or mother
        <select v-model="filters.parent">
          <option value="">Anyone</option>
          <option v-for="p in parentOptions" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
      </label>
      <label v-if="filters.parent">How far down?
        <select v-model.number="filters.depth"><option v-for="[n, label] in DEPTHS" :key="n" :value="n">{{ label }}</option></select>
      </label>
      <label>Has children?
        <select v-model="filters.children"><option value="">Either</option><option value="yes">Yes</option><option value="no">No</option></select>
      </label>
      <div class="field age">
        <span>Age</span>
        <div class="age-row">
          <input v-model.number="filters.ageMin" type="number" min="0" inputmode="numeric" placeholder="From" aria-label="Age from">
          <span>to</span>
          <input v-model.number="filters.ageMax" type="number" min="0" inputmode="numeric" placeholder="To" aria-label="Age to">
        </div>
        <div class="chips">
          <button type="button" @click="ageChip(0, 17)">Under 18</button>
          <button type="button" @click="ageChip(18, 59)">18–59</button>
          <button type="button" @click="ageChip(60, null)">60+</button>
        </div>
      </div>
      <label class="check"><input v-model="filters.soon" type="checkbox"> Birthday in the next 30 days</label>
      <label class="check"><input v-model="filters.missingOnly" type="checkbox"> Only people with missing details</label>
    </div>
    <p class="hint left">People without a birthday are left out when an age is set.</p>
  </details>

  <div class="db-bar">
    <p class="count" aria-live="polite">Showing <b>{{ shown.length }}</b> of {{ rows.length }} people <span class="sync" :class="status">· {{ syncLabel(status, pending) }}</span></p>
    <button v-if="active" class="link" @click="clearFilters">Clear filters</button>
    <details class="cols">
      <summary class="btn small">Columns</summary>
      <div class="cols-pop">
        <label v-for="c in COLUMNS" :key="c.key" class="check">
          <input type="checkbox" :checked="visible.includes(c.key)" :disabled="visible.length === 1 && visible.includes(c.key)" @change="toggleCol(c.key, ($event.target as HTMLInputElement).checked)">
          {{ c.label }}
        </label>
        <button class="link" @click="resetCols">Reset to default</button>
      </div>
    </details>
    <button class="btn small primary" :disabled="!shown.length" @click="exportCsv">Export CSV</button>
  </div>

  <div class="table-wrap">
    <table class="db">
      <thead>
        <tr>
          <th v-for="c in cols" :key="c.key" :aria-sort="sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'" :class="{ num: c.num }">
            <button @click="sortBy(c.key)">{{ c.label }}<span v-if="sort.key === c.key" aria-hidden="true">{{ sort.dir === 1 ? ' ↑' : ' ↓' }}</span></button>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in shown" :key="r.m.id">
          <td v-for="c in cols" :key="c.key" :class="{ num: c.num, muted: !(c.val(r) ?? '') }">
            <NuxtLink v-if="c.key === 'name'" :to="`/family-tree/${r.m.id}`">{{ r.m.name }}</NuxtLink>
            <template v-else>{{ cell(c, r) }}</template>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-if="!shown.length" class="empty">No one matches these filters. <button class="link" @click="clearFilters">Clear filters</button></p>
  </div>
</template>
