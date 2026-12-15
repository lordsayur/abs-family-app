<script setup lang="ts">
import type { FamilyEvent } from '@abs-family/shared'
defineProps<{ event: FamilyEvent }>()
</script>

<template>
  <NuxtLink :to="`/events/${event.id}`" class="card">
    <time class="date" :datetime="event.date"><b>{{ eventParts(event.date).day }}</b>{{ eventParts(event.date).month }}</time>
    <span class="ev">
      <span>{{ event.name }}</span>
      <small>{{ eventParts(event.date).full }}<template v-if="event.startTime"> · {{ timeRange(event.startTime, event.endTime) }}</template><template v-if="event.place"> · {{ event.place }}</template></small>
    </span>
  </NuxtLink>
</template>
