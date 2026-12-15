export default defineNuxtConfig({
  compatibilityDate: '2026-01-01',
  modules: ['@vite-pwa/nuxt'],

  runtimeConfig: {
    public: {
      // Set via NUXT_PUBLIC_SUPABASE_URL / NUXT_PUBLIC_SUPABASE_KEY in .env
      supabaseUrl: '',
      supabaseKey: '',
    },
  },

  vite: {
    server: {
      // Cloudflare tunnel hostname (abs-family.lordsayur.fyi)
      allowedHosts: ['.lordsayur.fyi'],
    },
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'ABS Family',
      short_name: 'ABS Family',
      description: 'ABS Family and its mini apps',
      start_url: '/',
      display: 'standalone',
      theme_color: '#ffffff',
      background_color: '#ffffff',
      // shortcut: icons are required for install; add them under public/ (see README roadmap)
      icons: [],
    },
    devOptions: {
      enabled: true,
    },
  },
})
