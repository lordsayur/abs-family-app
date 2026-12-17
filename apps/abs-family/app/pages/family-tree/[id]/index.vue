<script setup lang="ts">
import { ANIMAL_TYPES, type FamilyMember } from '@abs-family/shared'
const id = useRoute().params.id as string
// back to wherever the user came from; a direct visit (no history) falls back to the tree
const router = useRouter()
const goBack = () => (router.options.history.state.back ? router.back() : navigateTo('/family-tree'))
const { members, get, update, endMarriage, remove, deleteBlocker } = useFamilyMembers()
const m = computed(() => get(id))

// every change saves immediately; an empty name is rejected
const save = (e: Event, field: 'name' | 'gender' | 'birthDate' | 'position') => {
  const el = e.target as HTMLInputElement
  const v = el.value.trim()
  if (field === 'name' && !v) { el.value = m.value!.name; return }
  if (field === 'position') {
    const n = Number(v)
    if (v && !(Number.isInteger(n) && n > 0)) { el.value = String(m.value!.position ?? ''); return } // whole numbers from 1
    update(id, { position: v ? n : null })
    return
  }
  update(id, { [field]: v || null })
}
const some = (xs: (FamilyMember | undefined)[]) => xs.filter((x): x is FamilyMember => !!x)
const spouseWord = computed(() => (m.value?.gender === 'male' ? 'wives' : m.value?.gender === 'female' ? 'husband' : 'spouses'))
const relations = computed(() => [
  ['Father', some([get(m.value?.fatherId)]), false],
  ['Mother', some([get(m.value?.motherId)]), false],
  [spouseWord.value === 'wives' ? 'Wives' : spouseWord.value === 'husband' ? 'Husband' : 'Spouses', some(m.value?.spouseIds.map((s) => get(s)) ?? []), true],
  [`Ex-${spouseWord.value}`, some(m.value?.exSpouseIds.map((s) => get(s)) ?? []), false],
] as const)
const end = (s: FamilyMember) => confirm(`Mark the marriage to ${s.name} as ended?`) && endMarriage(id, s.id)

const photoBusy = ref(false)
const photoError = ref('')
const setPhoto = async (e: Event) => {
  const el = e.target as HTMLInputElement
  const file = el.files?.[0]
  el.value = '' // lets the same picture be chosen again
  if (!file) return
  photoBusy.value = true
  photoError.value = ''
  try { await update(id, { imageUrl: await uploadPhoto(id, file) }) } catch (err) { photoError.value = (err as Error).message } finally { photoBusy.value = false }
}

const blocker = computed(() => deleteBlocker(id))
const confirming = ref(false)
const typed = ref('')
const doDelete = async () => {
  await remove(id)
  await navigateTo('/family-tree', { replace: true })
}
// retyping the name is only required once it is a real name
const askDelete = () => (isDefaultName(m.value!.name) ? doDelete() : (confirming.value = true))
</script>

<template>
  <a href="/family-tree" class="back" @click.prevent="goBack">← Back</a>
  <p v-if="!m" class="empty">Member not found</p>
  <template v-else>
    <div class="photo">
      <MemberAvatar :member="m" />
      <div class="actions">
        <label class="btn small" :aria-disabled="photoBusy">{{ photoBusy ? 'Uploading…' : m.imageUrl ? 'Change photo' : 'Add photo' }}
          <input type="file" accept="image/*" :disabled="photoBusy" @change="setPhoto">
        </label>
        <button v-if="m.imageUrl" class="btn small del" @click="update(id, { imageUrl: null })">Remove</button>
      </div>
    </div>
    <p v-if="photoError" class="hint err left" role="alert">{{ photoError }}</p>
    <input class="title-input" :value="m.name" maxlength="60" aria-label="Name" @change="save($event, 'name')">
    <dl class="details">
      <div>
        <dt><label for="gender">Gender</label></dt>
        <dd>
          <select id="gender" :value="m.gender" :disabled="isGenderLocked(m, members)" @change="save($event, 'gender')">
            <option value="">Not set</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </dd>
      </div>
      <div>
        <dt><label for="position">Position</label></dt>
        <dd><input id="position" type="number" inputmode="numeric" min="1" step="1" :value="m.position ?? ''" @change="save($event, 'position')"></dd>
      </div>
      <div>
        <dt><label for="bday">Birthday</label></dt>
        <dd><input id="bday" type="date" :value="m.birthDate ?? ''" @change="save($event, 'birthDate')"></dd>
      </div>
      <div>
        <dt><label for="deceased">Deceased</label></dt>
        <dd><input id="deceased" type="checkbox" :checked="m.deceased" @change="update(id, { deceased: ($event.target as HTMLInputElement).checked, deathDate: null })"></dd>
      </div>
      <div>
        <dt><label for="animal">Animal</label></dt>
        <dd><input id="animal" type="checkbox" :checked="m.animal" @change="update(id, { animal: ($event.target as HTMLInputElement).checked, animalType: null })"></dd>
      </div>
      <div v-if="m.animal">
        <dt><label for="atype">Animal type</label></dt>
        <dd>
          <select id="atype" :value="m.animalType ?? ''" @change="update(id, { animalType: ($event.target as HTMLSelectElement).value || null })">
            <option value="">Select…</option>
            <option v-if="m.animalType && !(m.animalType in ANIMAL_TYPES)" :value="m.animalType">{{ m.animalType }}</option>
            <option v-for="(icon, t) in ANIMAL_TYPES" :key="t" :value="t">{{ icon }} {{ t }}</option>
          </select>
        </dd>
      </div>
      <div v-if="m.deceased">
        <dt><label for="dday">Date of death</label></dt>
        <dd><input id="dday" type="date" :min="m.birthDate ?? undefined" :value="m.deathDate ?? ''" @change="update(id, { deathDate: ($event.target as HTMLInputElement).value || null })"></dd>
      </div>
      <div v-for="[label, rel, canEnd] in relations" v-show="rel.length || !label.startsWith('Ex-')" :key="label">
        <dt>{{ label }}</dt>
        <dd>
          <span v-for="r in rel" :key="r.id" class="rel">
            <NuxtLink :to="`/family-tree/${r.id}`">{{ r.name }}</NuxtLink>
            <button v-if="canEnd" class="link" @click="end(r)">End</button>
          </span>
          <template v-if="!rel.length">—</template>
        </dd>
      </div>
    </dl>
    <div class="actions">
      <NuxtLink v-if="canAddSpouse(m)" :to="`/family-tree/${id}/add/spouse`" class="btn">+ Add spouse</NuxtLink>
      <p v-else-if="!m.gender" class="hint">Set a gender to add a spouse.</p>
      <NuxtLink v-if="!m.fatherId" :to="`/family-tree/${id}/add/father`" class="btn">+ Add father</NuxtLink>
      <NuxtLink v-if="!m.motherId" :to="`/family-tree/${id}/add/mother`" class="btn">+ Add mother</NuxtLink>
      <NuxtLink v-if="m.gender === 'female'" :to="`/family-tree/${id}/add/child`" class="btn">+ Add children</NuxtLink>
      <NuxtLink :to="`/family-tree?focus=${id}`" class="btn">Show their family in tree</NuxtLink>
    </div>
    <section class="danger">
      <p v-if="blocker" class="hint">{{ blocker }}</p>
      <button v-else-if="!confirming" class="btn del" @click="askDelete">Delete member</button>
      <form v-else @submit.prevent="doDelete">
        <label>Type <b>{{ m.name }}</b> to confirm<input v-model="typed" autocomplete="off" autofocus></label>
        <button class="btn del" :disabled="typed.trim() !== m.name">Delete permanently</button>
        <button type="button" class="link" @click="confirming = false; typed = ''">Cancel</button>
      </form>
    </section>
  </template>
</template>
