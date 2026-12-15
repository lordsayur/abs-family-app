<script setup lang="ts">
import type { Bar } from '~/utils/statistics'
const props = defineProps<{ bars: Bar[]; max?: number; suffix?: string }>()
const top = computed(() => props.max ?? Math.max(1, ...props.bars.map((b) => b.value)))
</script>

<template>
  <ul class="bars">
    <li v-for="b in bars" :key="b.label">
      <span class="bl">{{ b.label }}</span>
      <span class="track"><i :style="{ width: `${(b.value / top) * 100}%`, background: b.color }" /></span>
      <b>{{ b.value }}{{ suffix }}</b>
    </li>
  </ul>
</template>
