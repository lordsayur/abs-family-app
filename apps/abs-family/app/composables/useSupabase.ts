import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | undefined

export const hasSupabase = () => {
  const { supabaseUrl, supabaseKey } = useRuntimeConfig().public
  return !!(supabaseUrl && supabaseKey)
}

export const useSupabase = (): SupabaseClient => {
  if (!client) {
    const { supabaseUrl, supabaseKey } = useRuntimeConfig().public
    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Set NUXT_PUBLIC_SUPABASE_URL and NUXT_PUBLIC_SUPABASE_KEY in apps/abs-family/.env')
    }
    // a path like /supabase goes through this app's own origin (dev proxy), so phones on the tunnel can reach a local Supabase
    const url = supabaseUrl.startsWith('/') ? location.origin + supabaseUrl : supabaseUrl
    client = createClient(url, supabaseKey)
  }
  return client
}
