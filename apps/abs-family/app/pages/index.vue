<script setup lang="ts">
import { MINI_APPS } from '@abs-family/shared'

const { signedIn, refresh, signOut } = useAuth()
onMounted(refresh)

// TODO: replace with Supabase queries once the backend is set up
const hero = { image: `${useRuntimeConfig().app.baseURL}hero.jpg`, title: 'ABS Family', subtitle: 'Together, always.' }
const upcoming = [{ id: 'family-day-2026', name: 'Family Day 2026', date: '2026-12-25' }]
const past: typeof upcoming = []

const fmt = (d: string) => {
  const [y, m, day] = d.split('-').map(Number) as [number, number, number]
  return {
    day: String(day),
    month: new Date(y, m - 1, day).toLocaleString('en-GB', { month: 'short' }),
    full: new Date(y, m - 1, day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  }
}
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
    <h3 class="section-title">Mini apps</h3>
    <!-- shows 2 cards at a time; scrolls vertically beyond that -->
    <ul class="grid apps">
      <li v-for="app in MINI_APPS" :key="app.id">
        <NuxtLink v-if="app.id === 'family-tree'" :to="`/${app.id}`" class="card"><span class="dot" />{{ app.name }}</NuxtLink>
        <span v-else class="card"><span class="dot" />{{ app.name }}</span>
      </li>
    </ul>
  </section>

  <section>
    <h3 class="section-title">Upcoming events</h3>
    <ul class="grid">
      <li v-for="e in upcoming" :key="e.id" class="card">
        <time class="date" :datetime="e.date"><b>{{ fmt(e.date).day }}</b>{{ fmt(e.date).month }}</time>
        <span class="ev"><span>{{ e.name }}</span><small>{{ fmt(e.date).full }}</small></span>
      </li>
    </ul>
  </section>

  <section>
    <h3 class="section-title">Past events</h3>
    <ul class="grid">
      <li v-for="e in past" :key="e.id" class="card">{{ e.name }}</li>
      <li v-if="!past.length" class="empty">No past events yet</li>
    </ul>
  </section>

  <button v-if="signedIn" class="link signout" @click="signOut">Sign out</button>
</template>
