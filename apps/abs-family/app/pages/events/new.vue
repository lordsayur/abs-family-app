<script setup lang="ts">
const { add } = useEvents()
const name = ref('')
const date = ref('')
const place = ref('')
const link = ref('')
const mapLink = ref('')
const start = ref('')
const end = ref('')
const details = ref('')
const badTimes = computed(() => (end.value && !start.value) || (!!end.value && end.value <= start.value))
const busy = ref(false)
const problem = ref('')
const submit = async () => {
  busy.value = true
  problem.value = ''
  try { await navigateTo(`/events/${await add({ name: name.value.trim(), date: date.value, place: place.value.trim() || null, link: link.value.trim() || null, mapLink: mapLink.value.trim() || null, startTime: start.value || null, endTime: end.value || null, details: isBlankHtml(details.value) ? null : details.value })}`) }
  catch (e) { problem.value = (e as Error).message } finally { busy.value = false }
}
</script>

<template>
  <NuxtLink to="/events" class="back">← Events</NuxtLink>
  <h2 class="title">Add event</h2>
  <form class="rsvp" @submit.prevent="submit">
    <label>Name<input v-model="name" required maxlength="80" placeholder="e.g. Hari Raya gathering" autofocus></label>
    <label>Date<input v-model="date" type="date" required></label>
    <div class="two"><label>Starts (optional)<input v-model="start" type="time"></label><label>Ends (optional)<input v-model="end" type="time"></label></div>
    <p v-if="badTimes" class="hint err" role="alert">Set a start time, and make the end time after it.</p>
    <label>Place (optional)<input v-model="place" maxlength="120" placeholder="To be announced"></label>
    <label>Map location link (optional)<input v-model="mapLink" type="url" maxlength="300" placeholder="https://maps.google.com/…"></label>
    <label>Link (optional)<input v-model="link" type="url" maxlength="300" placeholder="https://…"></label>
    <div class="field"><span>Details (optional)</span><RichEditor v-model="details" /></div>
    <button class="btn primary" :disabled="busy || badTimes || !name.trim() || !date">Add event</button>
    <p v-if="problem" class="hint err" role="alert">{{ problem }}</p>
  </form>
</template>
