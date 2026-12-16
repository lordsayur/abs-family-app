<script setup lang="ts">
import type { FamilyMember } from '@abs-family/shared'

defineProps<{ options: FamilyMember[] }>()
const picked = defineModel<string[]>({ required: true })
const deep = defineModel<boolean>('deep', { required: true })
const q = ref('')
</script>

<template>
  <div class="field parents">
    <span>Father or mother <small v-if="picked.length" class="muted">· {{ picked.length }} selected <button type="button" class="link inline" @click="picked = []">clear</button></small></span>
    <input v-if="options.length > 8" v-model="q" type="search" placeholder="Find a name" aria-label="Find a father or mother" autocomplete="off">
    <ul class="plist">
      <li v-for="p in options.filter((o) => !q || picked.includes(o.id) || o.name.toLowerCase().includes(q.trim().toLowerCase()))" :key="p.id">
        <label class="check"><input v-model="picked" type="checkbox" :value="p.id"> {{ p.name }}</label>
      </li>
    </ul>
    <label v-if="picked.length" class="check"><input v-model="deep" type="checkbox"> Also include grandchildren and everyone further down</label>
  </div>
</template>

<style scoped>
.parents { grid-column: 1 / -1; }
.plist { list-style: none; margin: 0; padding: 4px 12px; max-height: 190px; overflow: auto; background: var(--bg); border: 1px solid var(--border); border-radius: 10px; }
.plist li { padding: 6px 0; }
.link.inline { padding: 0 4px; font-size: inherit; text-decoration: underline; }
</style>
