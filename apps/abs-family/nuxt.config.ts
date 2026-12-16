// GitHub Pages serves the app from /<repo>/; everywhere else it is served from the root
const base = process.env.NUXT_APP_BASE_URL || '/'

export default defineNuxtConfig({
  compatibilityDate: '2026-01-01',
  app: { baseURL: base },
  css: ['~/assets/css/app.css'],
  modules: ['@vite-pwa/nuxt'],

  // family data lives in the browser (local-first), so these pages gain nothing from SSR and would mismatch on hydration
  routeRules: {
    '/family-tree/**': { ssr: false },
    '/family-database': { ssr: false },
    '/events/**': { ssr: false }, // RSVPs and the member list are per-browser, so no server rendering
    '/lucky-draw/**': { ssr: false }, // sessions live in this browser, and WebGL needs one
    '/login': { ssr: false },
    // dev: lets phones on the tunnel reach the local Supabase through this app's origin (NUXT_PUBLIC_SUPABASE_URL=/supabase)
    '/supabase/**': { proxy: 'http://localhost:54321/**' },
  },

  runtimeConfig: {
    public: {
      // Set via NUXT_PUBLIC_SUPABASE_URL / NUXT_PUBLIC_SUPABASE_KEY in .env
      supabaseUrl: '',
      supabaseKey: '',
    },
  },

  vite: {
    plugins: [{
      // Through the Cloudflare tunnel, CSS is cached for hours regardless of Accept, but Vite serves the same URL as CSS (<link>)
      // and as JS (module import), so a cached copy of the wrong kind blanks the page. Dev responses must never be cached.
      name: 'dev-no-store',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use((_req, res, next) => {
          const set = res.setHeader.bind(res) as (k: string, v: unknown) => unknown
          ;(res as any).setHeader = (k: string, v: unknown) => set(k, k.toLowerCase() === 'cache-control' ? 'no-store' : v)
          next()
        })
      },
    }],
    server: {
      // Cloudflare tunnel hostname (abs-dev.lordsayur.fyi)
      allowedHosts: ['.lordsayur.fyi'],
    },
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'ABS Family',
      short_name: 'ABS',
      description: 'ABS Family and its mini apps',
      start_url: base,
      scope: base,
      display: 'standalone',
      theme_color: '#0b1210',
      background_color: '#0b1210',
      icons: [
        { src: `${base}icon-192.png`, sizes: '192x192', type: 'image/png' },
        { src: `${base}icon-512.png`, sizes: '512x512', type: 'image/png' },
        { src: `${base}icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    // The dev service worker caches the app shell, so every dev-server restart left browsers loading stale module URLs (blank page).
    // The PWA still works on the deployed site and in production builds.
    devOptions: {
      enabled: false,
    },
  },
})
