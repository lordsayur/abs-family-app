<script setup lang="ts">
import { MINI_APPS } from '@abs-family/shared'
</script>

<template>
  <main>
    <h1>ABS Family</h1>
    <ul>
      <li v-for="app in MINI_APPS" :key="app.id">{{ app.name }}</li>
    </ul>
  </main>
</template>
