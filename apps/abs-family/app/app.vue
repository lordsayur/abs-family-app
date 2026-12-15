<script setup lang="ts">
const { theme, toggle } = useTheme()
const route = useRoute()
const helpOpen = useState('key-help', () => false)

// Esc steps up one level; inside a field it first leaves the field, which also commits a pending edit
const onKey = (e: KeyboardEvent) => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
  if (isTyping(e.target)) {
    if (e.key === 'Escape') (e.target as HTMLElement).blur()
    return
  }
  if (e.key === '?') helpOpen.value = !helpOpen.value
  else if (e.key === 'Escape') {
    const to = parentOf(route.path)
    if (helpOpen.value) helpOpen.value = false
    else if (to) navigateTo(to)
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

useHead({
  htmlAttrs: { lang: 'en', 'data-theme': 'dark' },
  meta: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
    { name: 'theme-color', content: '#0b1210' },
    { name: 'apple-mobile-web-app-capable', content: 'yes' },
    { name: 'apple-mobile-web-app-title', content: 'ABS' },
    { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
  ],
  link: [{ rel: 'apple-touch-icon', href: `${useRuntimeConfig().app.baseURL}apple-touch-icon.png` }],
  // Apply saved theme before first paint to avoid a flash
  script: [{ innerHTML: "try{document.documentElement.dataset.theme=localStorage.getItem('theme')==='light'?'light':'dark'}catch(e){}" }],
})
</script>

<template>
  <header class="bar">
    <h1><NuxtLink to="/" aria-label="ABS Family home">ABS <span>Family</span></NuxtLink></h1>
    <button class="icon-btn" aria-label="Toggle theme" @click="toggle">{{ theme === 'dark' ? '☀' : '☾' }}</button>
  </header>
  <div class="app" :class="{ wide: route.path.startsWith('/family-database'), home: route.path === '/', tree: route.path.replace(/\/$/, '') === '/family-tree' }">
    <NuxtPage />
  </div>
  <KeyHelp />
</template>
