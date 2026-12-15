<script setup lang="ts">
import { MINI_APPS } from '@abs-family/shared'

const READY = ['family-tree', 'family-database', 'events', 'family-statistics'] // mini apps that have a page yet
const { signedIn, refresh, signOut } = useAuth()
onMounted(refresh)

// TODO: replace the hero with Supabase data once it is stored there; events come from useEvents()
const hero = { image: `${useRuntimeConfig().app.baseURL}hero.jpg`, title: 'ABS Family', subtitle: 'Together, always.' }
const { events, load: loadEvents } = useEvents()
onMounted(loadEvents)
const upcoming = computed(() => events.value.filter((e) => isUpcoming(e.date)))
const { members } = useFamilyMembers()
const soon = computed(() => birthdays(members.value))
const stats = computed(() => familyStats(members.value, ROOT_ID))
const month = new Date().getMonth() + 1
const monthCount = computed(() => members.value.filter((m) => Number(m.birthDate?.split('-')[1]) === month).length)
const today = computed(() => soon.value.filter((b) => b.daysAway === 0))
const later = computed(() => soon.value.filter((b) => b.daysAway > 0))
const when = (b: { daysAway: number; on: Date }) =>
  `${b.daysAway === 1 ? 'Tomorrow' : `In ${b.daysAway} days`} · ${b.on.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}`
</script>

<template>
  <section class="hero">
    <img :src="hero.image" alt="ABS Family gathering" fetchpriority="high">
    <div class="hero-text">
      <h2>{{ hero.title }}</h2>
      <p>{{ hero.subtitle }}</p>
    </div>
  </section>

  <ClientOnly>
    <section class="stats">
      <div class="stat"><span>Members</span><b>{{ stats.members }}</b></div>
      <div v-for="[label, t] in [['Children', stats.children], ['Grandchildren', stats.grandchildren]] as const" :key="label" class="stat">
        <span>{{ label }}</span><b>{{ t.total }}</b><small>♂ {{ t.male }} · ♀ {{ t.female }}</small>
      </div>
    </section>
  </ClientOnly>

  <div class="home-cols">
  <div class="home-main">
  <section>
    <h3 class="section-title">Upcoming events</h3>
    <ul class="grid">
      <li v-for="e in upcoming" :key="e.id"><EventCard :event="e" /></li>
      <li v-if="!upcoming.length" class="empty">No upcoming events</li>
    </ul>
  </section>

  <ClientOnly>
    <section>
      <h3 class="section-title">Birthdays today</h3>
      <ul class="grid">
        <li v-for="b in today" :key="b.member.id">
          <NuxtLink :to="`/family-tree/${b.member.id}`" class="card"><MemberAvatar :member="b.member" /><span class="ev"><span>{{ b.member.name }} 🎂</span><small>Turns {{ b.turning }} today</small></span></NuxtLink>
        </li>
        <li v-if="!today.length" class="empty">No birthdays today</li>
      </ul>
    </section>

    <section>
      <h3 class="section-title">Upcoming birthdays</h3>
      <ul class="grid">
        <li v-for="b in later" :key="b.member.id">
          <NuxtLink :to="`/family-tree/${b.member.id}`" class="card"><MemberAvatar :member="b.member" /><span class="ev"><span>{{ b.member.name }}</span><small>Turns {{ b.turning }} · {{ when(b) }}</small></span></NuxtLink>
        </li>
        <li v-if="!later.length" class="empty">No birthdays in the next 30 days</li>
        <li>
          <NuxtLink :to="`/family-database?month=${month}`" class="card"><span class="dot" /><span class="ev"><span>All {{ MONTHS[month - 1] }} birthdays</span><small>{{ monthCount }} in the Family Database</small></span></NuxtLink>
        </li>
      </ul>
    </section>
  </ClientOnly>
  </div>

  <section class="home-apps">
    <h3 class="section-title">Mini apps</h3>
    <ul class="grid">
      <li v-for="app in MINI_APPS" :key="app.id">
        <NuxtLink v-if="READY.includes(app.id)" :to="`/${app.id}`" class="card"><span class="dot" />{{ app.name }}</NuxtLink>
        <span v-else class="card"><span class="dot" />{{ app.name }}</span>
      </li>
    </ul>
  </section>
  </div>

  <button v-if="signedIn" class="link signout" @click="signOut">Sign out</button>
</template>
