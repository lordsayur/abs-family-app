<script setup lang="ts">
import type { Draft } from '~/composables/useFamilyMembers'

const { id, kind } = useRoute().params as { id: string; kind: string }
const { get, addSpouse, addParent, addChildren } = useFamilyMembers()
const m = get(id)

const LABEL: Record<string, string> = { spouse: 'Add spouse', father: 'Add father', mother: 'Add mother', child: 'Add children' }
const fixed = kind === 'father' ? 'male' : kind === 'mother' ? 'female' : kind === 'spouse' ? (m?.gender === 'male' ? 'female' : 'male') : undefined
const blank = (): Draft => ({
  name: `New ${kind}`,
  gender: fixed ?? null,
  birthDate: null,
  position: null,
})
const rows = ref<Draft[]>([blank()])
const spouses = [...(m?.spouseIds ?? []), ...(m?.exSpouseIds ?? [])].map((s) => get(s)!)
const otherParent = ref<string | null>(m?.spouseIds[0] ?? (spouses.length === 1 ? spouses[0]!.id : null))
const saving = ref(false)
// mirrors the detail page: no second father/mother, spouse limits apply
const allowed = computed(() => m && kind in LABEL && !(kind === 'spouse' && !canAddSpouse(m)) && !(kind === 'child' && m.gender !== 'female') && !(kind === 'father' && m.fatherId) && !(kind === 'mother' && m.motherId))

const save = async () => {
  saving.value = true
  const ds = rows.value.map((r) => ({ ...r, birthDate: r.birthDate || null, position: Number(r.position) > 0 ? Math.trunc(Number(r.position)) : null }))
  if (kind === 'child') await addChildren(id, ds, otherParent.value)
  else if (kind === 'spouse') await addSpouse(id, ds[0]!)
  else await addParent(id, kind as 'father' | 'mother', ds[0]!)
  await navigateTo(`/family-tree/${id}`, { replace: true })
}
</script>

<template>
  <NuxtLink :to="`/family-tree/${id}`" class="back">← {{ m?.name ?? 'Back' }}</NuxtLink>
  <p v-if="!allowed" class="empty">Can't add this here</p>
  <form v-else @submit.prevent="save">
    <h2 class="title">{{ LABEL[kind] }}</h2>
    <label v-if="kind === 'child' && spouses.length > 1" class="row">Father
      <select v-model="otherParent">
        <option v-for="s in spouses" :key="s.id" :value="s.id">{{ s.name }}{{ m!.exSpouseIds.includes(s.id) ? ' (ex)' : '' }}</option>
        <option :value="null">Unknown</option>
      </select>
    </label>
    <fieldset v-for="(r, i) in rows" :key="i" class="row">
      <label>Name<input v-model="r.name" required maxlength="60" autocomplete="off" @focus="($event.target as HTMLInputElement).select()"></label>
      <label v-if="!fixed">Gender
        <select v-model="r.gender">
          <option :value="null">Not set</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
        </select>
      </label>
      <label>Position<input v-model.number="r.position" type="number" inputmode="numeric" min="1" step="1"></label>
      <label>Birthday<input v-model="r.birthDate" type="date"></label>
      <button v-if="rows.length > 1" type="button" class="link" @click="rows.splice(i, 1)">Remove</button>
    </fieldset>
    <button v-if="kind === 'child'" type="button" class="btn" @click="rows.push(blank())">+ Add another child</button>
    <button class="btn primary" :disabled="saving">Save</button>
  </form>
</template>
