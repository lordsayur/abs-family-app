<script setup lang="ts">
const { events, loading, error, load } = useEvents()
onMounted(load)
const byDate = (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date)
const upcoming = computed(() => events.value.filter((e) => isUpcoming(e.date)).sort(byDate))
const past = computed(() => events.value.filter((e) => !isUpcoming(e.date)).sort((a, b) => byDate(b, a)))
</script>

<template>
  <NuxtLink to="/" class="back">← Home</NuxtLink>
  <h2 class="title">Events</h2>
  <NuxtLink to="/events/new" class="btn small">+ Add event</NuxtLink>
  <p v-if="error" class="hint err left" role="alert">{{ error }} <button class="link" @click="load()">Try again</button></p>

  <section>
    <h3 class="section-title">Upcoming</h3>
    <ul class="grid">
      <li v-for="e in upcoming" :key="e.id"><EventCard :event="e" /></li>
      <li v-if="!upcoming.length" class="empty">{{ loading ? 'Loading…' : 'No upcoming events' }}</li>
    </ul>
  </section>

  <section>
    <h3 class="section-title">Past</h3>
    <ul class="grid">
      <li v-for="e in past" :key="e.id"><EventCard :event="e" /></li>
      <li v-if="!past.length" class="empty">{{ loading ? 'Loading…' : 'No past events yet' }}</li>
    </ul>
  </section>
</template>
