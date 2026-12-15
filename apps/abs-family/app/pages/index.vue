<script setup lang="ts">
import { MINI_APPS } from '@abs-family/shared'

const READY = ['family-tree', 'family-database', 'events'] // mini apps that have a page yet
const { signedIn, refresh, signOut } = useAuth()
onMounted(refresh)

// TODO: replace the hero with Supabase data once it is stored there; events come from useEvents()
const hero = { image: `${useRuntimeConfig().app.baseURL}hero.jpg`, title: 'ABS Family', subtitle: 'Together, always.' }
const { events, load: loadEvents } = useEvents()
onMounted(loadEvents)
const upcoming = computed(() => events.value.filter((e) => isUpcoming(e.date)))
const past = computed(() => events.value.filter((e) => !isUpcoming(e.date)))
</script>

<template>
  <section class="hero">
    <img :src="hero.image" alt="ABS Family gathering" fetchpriority="high">
    <div class="hero-text">
      <h2>{{ hero.title }}</h2>
      <p>{{ hero.subtitle }}</p>
    </div>
  </section>

  <section>
    <h3 class="section-title">Upcoming events</h3>
    <ul class="grid">
      <li v-for="e in upcoming" :key="e.id"><EventCard :event="e" /></li>
      <li v-if="!upcoming.length" class="empty">No upcoming events</li>
    </ul>
  </section>

  <section>
    <h3 class="section-title">Past events</h3>
    <ul class="grid">
      <li v-for="e in past" :key="e.id"><EventCard :event="e" /></li>
      <li v-if="!past.length" class="empty">No past events yet</li>
    </ul>
  </section>

  <section>
    <h3 class="section-title">Mini apps</h3>
    <ul class="grid">
      <li v-for="app in MINI_APPS" :key="app.id">
        <NuxtLink v-if="READY.includes(app.id)" :to="`/${app.id}`" class="card"><span class="dot" />{{ app.name }}</NuxtLink>
        <span v-else class="card"><span class="dot" />{{ app.name }}</span>
      </li>
    </ul>
  </section>

  <button v-if="signedIn" class="link signout" @click="signOut">Sign out</button>
</template>
