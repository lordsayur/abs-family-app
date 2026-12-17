<script setup lang="ts">
const id = useRoute().params.id as string
const { sessions } = useLuckyDraw()
const s = computed(() => sessions.value.find((x) => x.id === id))
const jar = ref<{ draw: () => void }>()

const byId = computed(() => new Map(s.value?.entrants.map((e) => [e.id, e])))
const nameOf = (eid: string) => byId.value.get(eid)?.name ?? ''
const inJar = computed(() => s.value?.entrants.filter((e) => !e.absent && !s.value!.picked.includes(e.id)) ?? [])
const waiting = computed(() => inJar.value.length - (s.value?.pending ? 1 : 0)) // papers lying in the jar
const revealed = ref('') // the winner shown in the pop-up

const grabbed = () => { // the paper is in the hand: decide whose it is, and save at once so a reload keeps it
  const pool = inJar.value
  if (s.value && pool.length) s.value.pending = pool[crypto.getRandomValues(new Uint32Array(1))[0]! % pool.length]!.id
}
const reveal = () => {
  const p = s.value?.pending
  if (!p) return
  s.value!.picked.push(p)
  s.value!.pending = null
  revealed.value = p
}
const setAbsent = (eid: string, absent: boolean) => {
  byId.value.get(eid)!.absent = absent
  if (absent && s.value!.pending === eid) s.value!.pending = null
}
const startOver = () => {
  if (!confirm('Put every name back in the jar and clear the winners?')) return
  Object.assign(s.value!, { picked: [], pending: null })
  s.value!.entrants.forEach((e) => { e.absent = false })
  revealed.value = ''
}
</script>

<template>
  <NuxtLink to="/lucky-draw" class="back">← Lucky Draw</NuxtLink>
  <ClientOnly>
    <p v-if="!s" class="empty">This session is not on this device. Sessions are saved locally only.</p>
    <template v-else>
      <h2 class="title">{{ s.name }}</h2>
      <p class="hint left sub">{{ s.source }} · {{ waiting + (s.pending ? 1 : 0) }} left in the jar · {{ s.picked.length }} drawn</p>

      <div class="stage">
        <LuckyJar ref="jar" :count="waiting" :held="!!s.pending" :disabled="!inJar.length" @grabbed="grabbed" @released="s.pending = null" />
        <div class="bar">
          <button v-if="s.pending" class="btn fest pulse" @click="reveal">🎁 Reveal the name</button>
          <p v-else-if="!inJar.length" class="hint">The jar is empty.</p>
          <p v-else class="hint">Press and hold to open the hand, drag into the jar to stir, let go to grab a slip.</p>
          <p v-if="s.pending" class="hint">Not this one? Press and hold again to put it back.</p>
          <button v-if="!s.pending && inJar.length" class="btn fest alt" @click="jar?.draw()">🎲 Draw without the hand</button>
        </div>
      </div>

      <section>
        <h3 class="section-title">Winners</h3>
        <ol v-if="s.picked.length" class="names">
          <li v-for="p in s.picked" :key="p">
            <button type="button" :class="{ gone: byId.get(p)?.absent }" :aria-pressed="!!byId.get(p)?.absent" @click="setAbsent(p, !byId.get(p)?.absent)">
              <span>{{ nameOf(p) }}</span><small v-if="byId.get(p)?.father">{{ byId.get(p)?.father }}</small>
            </button>
          </li>
        </ol>
        <p v-else class="empty">No one drawn yet</p>
      </section>

      <details class="panel">
        <summary>Names in the jar <span class="badge">{{ inJar.length }}</span></summary>
        <ul class="names">
          <li v-for="e in s.entrants.filter((x) => !s!.picked.includes(x.id))" :key="e.id">
            <button type="button" :class="{ gone: e.absent }" :aria-pressed="e.absent" @click="setAbsent(e.id, !e.absent)">
              <span>{{ e.name }}</span><small v-if="e.father">{{ e.father }}</small>
            </button>
          </li>
        </ul>
      </details>

      <button class="link" @click="startOver">Start over</button>

      <div v-if="revealed" class="pop" role="dialog" aria-modal="true" aria-label="The winner" @click.self="revealed = ''">
        <div class="slip">
          <span class="party" aria-hidden="true">🎉 🎊 🎉</span>
          <small>The lucky name is</small>
          <b>{{ nameOf(revealed) }}</b>
          <span v-if="byId.get(revealed)?.father" class="of">{{ byId.get(revealed)?.father }}</span>
          <label class="check"><input type="checkbox" :checked="byId.get(revealed)?.absent" @change="setAbsent(revealed, ($event.target as HTMLInputElement).checked)"> Not present</label>
          <button class="btn fest" autofocus @click="revealed = ''">Done</button>
        </div>
      </div>
    </template>
  </ClientOnly>
</template>

<style scoped>
.sub { padding: 0; margin: -12px 0 12px; }
.stage { margin-bottom: 20px; }
.bar { display: grid; gap: 8px; justify-items: center; justify-content: center; text-align: center; min-height: 72px; padding: 12px 0 0; }
.bar .btn { max-width: 360px; }
.pulse { animation: pulse 1.4s ease-in-out infinite; }
@keyframes pulse { 50% { transform: scale(1.04); } }
.party { font-size: 1.6rem; letter-spacing: .3em; }
.names { list-style: none; margin: 0 0 16px; padding: 0; display: grid; }
ol.names { counter-reset: n; }
.names li { display: flex; align-items: center; border-bottom: 1px solid var(--border); }
ol.names li::before { counter-increment: n; content: counter(n); width: 1.6em; padding-left: 16px; color: var(--muted); }
ol.names button { padding-left: 8px; }
.names button { flex: 1; display: grid; gap: 2px; padding: 10px 16px; text-align: left; font: inherit; color: var(--text); background: none; border: 0; cursor: pointer; }
.names button span { font-weight: 600; }
.names button small { color: var(--muted); }
.names button.gone span, .names button.gone small { text-decoration: line-through; color: var(--muted); }
.slip .of { margin-top: -8px; color: #8a7d62; }
.panel .names { margin: 0; max-height: 50vh; overflow: auto; }
.pop { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: 20px; background: rgb(0 0 0 / .6); }
.slip { border-top: 8px solid #ff3d81; display: grid; gap: 14px; justify-items: center; width: min(420px, 100%); padding: 32px 24px; text-align: center; color: #2b2417; background: #fffdf5; border-radius: 6px; box-shadow: 0 20px 60px rgb(0 0 0 / .5); animation: unfold .6s cubic-bezier(.2, .9, .3, 1.2); }
.slip small { color: #8a7d62; letter-spacing: .08em; text-transform: uppercase; }
.slip b { font-size: clamp(1.8rem, 8vw, 2.6rem); line-height: 1.15; overflow-wrap: anywhere; }
.slip .check { color: #5a4f3a; }
.slip { color-scheme: light; }
.slip input { accent-color: #ff3d81; }
.slip .btn { max-width: 240px; }
@keyframes unfold { from { transform: scale(.2) rotate(-12deg); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .slip, .pulse { animation: none; } }
</style>
