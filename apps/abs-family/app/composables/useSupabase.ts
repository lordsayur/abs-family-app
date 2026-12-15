import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | undefined

export const useSupabase = (): SupabaseClient => {
  if (!client) {
    const { supabaseUrl, supabaseKey } = useRuntimeConfig().public
    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Set NUXT_PUBLIC_SUPABASE_URL and NUXT_PUBLIC_SUPABASE_KEY in apps/abs-family/.env')
    }
    client = createClient(supabaseUrl, supabaseKey)
  }
  return client
}
