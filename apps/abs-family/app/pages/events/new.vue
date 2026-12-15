<script setup lang="ts">
const { add } = useEvents()
const name = ref('')
const date = ref('')
const place = ref('')
const link = ref('')
const busy = ref(false)
const problem = ref('')
const submit = async () => {
  busy.value = true
  problem.value = ''
  try { await navigateTo(`/events/${await add({ name: name.value.trim(), date: date.value, place: place.value.trim() || null, link: link.value.trim() || null })}`) }
  catch (e) { problem.value = (e as Error).message } finally { busy.value = false }
}
</script>

<template>
  <NuxtLink to="/events" class="back">← Events</NuxtLink>
  <h2 class="title">Add event</h2>
  <form class="rsvp" @submit.prevent="submit">
    <label>Name<input v-model="name" required maxlength="80" placeholder="e.g. Hari Raya gathering" autofocus></label>
    <label>Date<input v-model="date" type="date" required></label>
    <label>Place (optional)<input v-model="place" maxlength="120" placeholder="To be announced"></label>
    <label>Link (optional)<input v-model="link" type="url" maxlength="300" placeholder="https://…"></label>
    <button class="btn primary" :disabled="busy || !name.trim() || !date">Add event</button>
    <p v-if="problem" class="hint err" role="alert">{{ problem }}</p>
  </form>
</template>
