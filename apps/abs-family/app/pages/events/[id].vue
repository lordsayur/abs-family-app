<script setup lang="ts">
import type { RsvpStatus } from '@abs-family/shared'

const id = useRoute().params.id as string
const { events, loading: loadingEvent, load: loadEvents, update, remove: removeEvent } = useEvents()
onMounted(loadEvents)
const event = computed(() => events.value.find((e) => e.id === id))
const { members, status, pending, syncNow } = useFamilyMembers()
const { rsvps, loading, error, load, save, remove } = useRsvps(id)
onMounted(() => load())

const STATUSES: { value: RsvpStatus; label: string }[] = [
  { value: 'going', label: 'Going' },
  { value: 'maybe', label: 'Maybe' },
  { value: 'not_going', label: "Can't make it" },
]
const label = (s: RsvpStatus) => STATUSES.find((x) => x.value === s)!.label

const open = computed(() => !!event.value && isUpcoming(event.value.date))
const people = computed(() => [...members.value].sort((a, b) => a.name.localeCompare(b.name)))
const replyOf = computed(() => new Map(rsvps.value.map((r) => [r.memberId, r.status])))
const nameOf = (memberId: string) => members.value.find((m) => m.id === memberId)?.name ?? 'Former family member'

const grouped = computed(() => STATUSES.map((s) => ({
  ...s,
  names: rsvps.value.filter((r) => r.status === s.value).map((r) => nameOf(r.memberId)).sort((a, b) => a.localeCompare(b)),
})))
const waiting = computed(() => people.value.filter((m) => !replyOf.value.has(m.id)).map((m) => m.name))

const memberId = ref('')
const choice = ref<RsvpStatus | ''>('')
watch(memberId, (m) => { choice.value = replyOf.value.get(m) ?? '' }) // picking someone who already replied shows their answer
const busy = ref(false)
const note = ref('')
const problem = ref('')

const run = async (fn: () => Promise<void>, done: string) => {
  busy.value = true
  note.value = problem.value = ''
  try { await fn(); note.value = done } catch (e) { problem.value = (e as Error).message } finally { busy.value = false }
}
const submit = () => run(async () => {
  // a reply points at a family member, so that member must already be on the server
  for (let i = 0; i < 3 && pending.value; i++) await syncNow()
  if (pending.value) throw new Error('The family tree is still uploading. Please try again in a moment.')
  await save(memberId.value, choice.value as RsvpStatus)
}, 'Saved. Thank you!')

const edit = async (e: Event, field: 'name' | 'date' | 'place' | 'link' | 'mapLink' | 'startTime' | 'endTime') => {
  const el = e.target as HTMLInputElement
  const v = el.value.trim()
  const old = event.value![field] ?? ''
  if ((field === 'link' || field === 'mapLink') && v && !/^https?:\/\//i.test(v)) { el.value = old; editError.value = 'The link must start with http:// or https://'; return }
  if (field === 'startTime' || field === 'endTime') {
    const s = field === 'startTime' ? v : event.value!.startTime ?? '', n = field === 'endTime' ? v : event.value!.endTime ?? ''
    if (n && (!s || n <= s)) { el.value = old; editError.value = 'Set a start time, and make the end time after it.'; return }
  }
  if (field !== 'place' && field !== 'link' && field !== 'mapLink' && field !== 'startTime' && field !== 'endTime' && !v) { el.value = old; return } // name and date are required
  if (v === old) return
  editError.value = ''
  try { await update(id, { [field]: v || null }) } catch (err) { el.value = old; editError.value = (err as Error).message }
}
const editError = ref('')
const safeDetails = computed(() => sanitizeHtml(event.value?.details))
const editing = ref(false)
const draft = ref('')
const startDetails = () => { draft.value = event.value?.details ?? ''; editing.value = true }
const saveDetails = async () => {
  editError.value = ''
  try { await update(id, { details: isBlankHtml(draft.value) ? null : draft.value }); editing.value = false } catch (err) { editError.value = (err as Error).message }
}
const confirmDelete = ref(false)
const del = async () => {
  try { await removeEvent(id); await navigateTo('/events') } catch (err) { editError.value = (err as Error).message }
}
const withdraw = () => run(async () => { await remove(memberId.value); choice.value = '' }, 'Reply removed.')
</script>

<template>
  <NuxtLink to="/events" class="back">← Events</NuxtLink>
  <p v-if="!event" class="empty">{{ loadingEvent ? 'Loading…' : 'Event not found' }}</p>
  <template v-else>
    <input class="title-input" :value="event.name" maxlength="80" aria-label="Event name" @change="edit($event, 'name')">
    <dl class="details">
      <div><dt><label for="ev-date">Date</label></dt><dd><input id="ev-date" type="date" :value="event.date" required @change="edit($event, 'date')"></dd></div>
      <div><dt><label for="ev-start">Starts</label></dt><dd><input id="ev-start" type="time" :value="event.startTime ?? ''" @change="edit($event, 'startTime')"></dd></div>
      <div><dt><label for="ev-end">Ends</label></dt><dd><input id="ev-end" type="time" :value="event.endTime ?? ''" @change="edit($event, 'endTime')"></dd></div>
      <div><dt>When</dt><dd>{{ eventParts(event.date).full }}<template v-if="event.startTime">, {{ timeRange(event.startTime, event.endTime) }}</template> · {{ countdown(event.date) }}</dd></div>
      <div><dt><label for="ev-place">Place</label></dt><dd><input id="ev-place" :value="event.place ?? ''" maxlength="120" placeholder="To be announced" @change="edit($event, 'place')"></dd></div>
      <div><dt><label for="ev-map">Map location</label></dt><dd><input id="ev-map" type="url" :value="event.mapLink ?? ''" maxlength="300" placeholder="https://maps.google.com/…" @change="edit($event, 'mapLink')"></dd></div>
      <div v-if="event.mapLink"><dt /><dd><a :href="event.mapLink" target="_blank" rel="noopener noreferrer">Open map ↗</a></dd></div>
      <div><dt><label for="ev-link">Link</label></dt><dd><input id="ev-link" type="url" :value="event.link ?? ''" maxlength="300" placeholder="https://…" @change="edit($event, 'link')"></dd></div>
      <div v-if="event.link"><dt /><dd><a :href="event.link" target="_blank" rel="noopener noreferrer">Open link ↗</a></dd></div>
    </dl>
    <p v-if="editError" class="hint err left" role="alert">{{ editError }}</p>

    <section>
      <h3 class="section-title">Details</h3>
      <template v-if="editing">
        <RichEditor v-model="draft" />
        <div class="actions"><button class="btn primary" @click="saveDetails">Save details</button><button class="link" @click="editing = false">Cancel</button></div>
      </template>
      <template v-else>
        <div v-if="safeDetails" class="rich" v-html="safeDetails" />
        <p v-else class="hint left">No details yet.</p>
        <button class="btn small" @click="startDetails">{{ safeDetails ? 'Edit details' : 'Add details' }}</button>
      </template>
    </section>

    <section>
      <h3 class="section-title">RSVP</h3>
      <p class="notice">
        Replies are linked to people in the <b>Family Tree</b>. If your name isn't in the list, please
        <NuxtLink to="/family-tree">add yourself to the family tree</NuxtLink> first, then come back.
      </p>

      <form v-if="open" class="rsvp" @submit.prevent="submit">
        <label>Who is replying?
          <select v-model="memberId" required>
            <option value="" disabled>Choose a family member…</option>
            <option v-for="m in people" :key="m.id" :value="m.id">{{ m.name }}{{ replyOf.get(m.id) ? ` — ${label(replyOf.get(m.id)!)}` : '' }}</option>
          </select>
        </label>
        <p v-if="status === 'syncing'" class="hint left">Loading the family list…</p>
        <div class="seg" role="radiogroup" aria-label="Your answer">
          <label v-for="s in STATUSES" :key="s.value" :class="{ on: choice === s.value }">
            <input v-model="choice" type="radio" name="status" :value="s.value" required>{{ s.label }}
          </label>
        </div>
        <button class="btn primary" :disabled="busy || !memberId || !choice">{{ replyOf.has(memberId) ? 'Update reply' : 'Send reply' }}</button>
        <button v-if="replyOf.has(memberId)" type="button" class="link" :disabled="busy" @click="withdraw">Remove this reply</button>
        <p v-if="note" class="hint ok" role="status">{{ note }}</p>
        <p v-if="problem" class="hint err" role="alert">{{ problem }}</p>
      </form>
      <p v-else class="hint left">This event has passed, so replies are closed.</p>
    </section>

    <section>
      <h3 class="section-title">Who's coming</h3>
      <p v-if="loading" class="hint left">Loading replies…</p>
      <p v-else-if="error" class="hint err left" role="alert">{{ error }} <button class="link" @click="load()">Try again</button></p>
      <template v-else>
        <dl class="details">
          <div v-for="g in grouped" :key="g.value">
            <dt>{{ g.label }} <b>({{ g.names.length }})</b></dt>
            <dd class="names">{{ g.names.join(', ') || '—' }}</dd>
          </div>
        </dl>
        <details v-if="waiting.length" class="panel">
          <summary>No reply yet ({{ waiting.length }})</summary>
          <p class="names pad">{{ waiting.join(', ') }}</p>
        </details>
      </template>
    </section>

    <section class="danger">
      <button v-if="!confirmDelete" class="btn del" @click="confirmDelete = true">Delete event</button>
      <div v-else class="actions">
        <p class="hint">Delete <b>{{ event.name }}</b> and all its replies? This cannot be undone.</p>
        <button class="btn del" @click="del">Yes, delete event</button>
        <button class="link" @click="confirmDelete = false">Cancel</button>
      </div>
    </section>
  </template>
</template>
