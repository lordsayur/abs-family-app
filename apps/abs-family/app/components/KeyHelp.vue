<script setup lang="ts">
const open = useState('key-help', () => false)
const rows = [
  ['Esc', 'Go back one level (leaves a field first)'],
  ['?', 'Show or hide this help'],
  ['← ↑ → ↓', 'Family tree: pan (Shift = faster)'],
  ['+  /  −', 'Family tree: zoom in / out'],
  ['0', 'Family tree: centre on the root couple'],
]
</script>

<template>
  <div v-if="open" class="keyhelp" @click.self="open = false">
    <div role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" class="keyhelp-card">
      <h2 class="title">Keyboard shortcuts</h2>
      <dl class="details">
        <div v-for="[k, what] in rows" :key="k"><dt><kbd>{{ k }}</kbd></dt><dd>{{ what }}</dd></div>
      </dl>
      <button class="btn" @click="open = false">Close</button>
    </div>
  </div>
</template>
