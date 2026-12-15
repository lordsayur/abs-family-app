import type { RsvpStatus } from '@abs-family/shared'

export interface Rsvp { memberId: string; status: RsvpStatus }

/** Replies to one event, stored online in `event_rsvps` (one per family member). */
export const useRsvps = (eventId: string) => {
  const rsvps = ref<Rsvp[]>([])
  const loading = ref(true)
  const error = ref('')
  const fail = (e: unknown, what: string) => {
    console.warn('rsvp', what, e)
    return new Error(`Could not ${what}. Check your connection and try again.`)
  }

  const load = async (quiet = false) => {
    if (!quiet) loading.value = true
    error.value = ''
    try {
      if (!hasSupabase()) throw new Error('Replies are stored online, and the online database is not set up here.')
      const { data, error: e } = await useSupabase().from('event_rsvps').select('member_id, status').eq('event_id', eventId)
      if (e) throw e
      rsvps.value = (data ?? []).map((r) => ({ memberId: r.member_id, status: r.status }))
    } catch (e) {
      error.value = e instanceof Error && e.message.startsWith('Replies') ? e.message : fail(e, 'load the replies').message
    } finally {
      loading.value = false
    }
  }

  return {
    rsvps, loading, error, load,
    async save(memberId: string, status: RsvpStatus) {
      try {
        const { error: e } = await useSupabase().from('event_rsvps')
          .upsert({ event_id: eventId, member_id: memberId, status, updated_at: new Date().toISOString() }, { onConflict: 'event_id,member_id' })
        if (e) throw e
      } catch (e) { throw fail(e, 'save the reply') }
      await load(true)
    },
    async remove(memberId: string) {
      try {
        const { error: e } = await useSupabase().from('event_rsvps').delete().eq('event_id', eventId).eq('member_id', memberId)
        if (e) throw e
      } catch (e) { throw fail(e, 'remove the reply') }
      await load(true)
    },
  }
}
