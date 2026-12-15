<script setup lang="ts">
const { theme, toggle } = useTheme()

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
  <div class="app">
    <header class="bar">
      <h1>ABS <span>Family</span></h1>
      <button class="icon-btn" aria-label="Toggle theme" @click="toggle">{{ theme === 'dark' ? '☀' : '☾' }}</button>
    </header>
    <NuxtPage />
  </div>
</template>
