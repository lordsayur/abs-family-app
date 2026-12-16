<script setup lang="ts">
const { members } = useFamilyMembers()
const rows = computed(() => buildRows(members.value.filter((m) => !m.animal), memberGenerations(members.value)))
const s = computed(() => statistics(rows.value))
const pct = (n: number) => (s.value.total ? (n / s.value.total) * 100 : 0)
const donut = computed(() => `conic-gradient(var(--male) 0 ${pct(s.value.male)}%, var(--female) 0 ${pct(s.value.male + s.value.female)}%, var(--border) 0)`)
const pmax = computed(() => Math.max(1, ...s.value.pyramid.flatMap((p) => [p.male, p.female])))
const gmax = computed(() => Math.max(1, ...s.value.generations.flatMap((p) => [p.male, p.female])))
const heatMax = computed(() => Math.max(1, ...s.value.heat.flat()))
const GW = 300, GH = 100
const growthPath = computed(() => {
  const g = s.value.growth
  if (g.length < 2) return ''
  const y0 = g[0]!.year, span = g[g.length - 1]!.year - y0 || 1, top = g[g.length - 1]!.total
  return g.map((p, i) => `${i ? 'L' : 'M'}${((p.year - y0) / span) * GW},${GH - (p.total / top) * GH}`).join(' ')
})
const completeness = computed(() => s.value.completeness.map((b) => ({ ...b, value: Math.round(pct(b.value)) })))
</script>

<template>
  <NuxtLink to="/" class="back">← Home</NuxtLink>
  <h2 class="title">Family Statistics</h2>

  <ClientOnly>
    <section class="stats stats-4">
      <div class="stat"><span>Members</span><b>{{ s.total }}</b><small>♂ {{ s.male }} · ♀ {{ s.female }}<template v-if="s.deceased"> · {{ s.deceased }} deceased</template></small></div>
      <div class="stat"><span>Average age (living)</span><b>{{ s.avgAge ?? '—' }}</b><small>Median {{ s.medianAge ?? '—' }}</small></div>
      <div class="stat"><span>Oldest living</span><b>{{ s.oldest?.age ?? '—' }}</b><small>{{ s.oldest?.m.name }}</small></div>
      <div class="stat"><span>Youngest living</span><b>{{ s.youngest?.age ?? '—' }}</b><small>{{ s.youngest?.m.name }}</small></div>
    </section>

    <div class="charts">
      <section class="panel chart">
        <h3 class="section-title">Male vs female</h3>
        <div class="donut-row">
          <div class="donut" :style="{ background: donut }" role="img" :aria-label="`${s.male} male, ${s.female} female, ${s.unset} not set`"><span>{{ s.total }}</span></div>
          <ul class="legend">
            <li><i style="background: var(--male)" />Male <b>{{ s.male }}</b></li>
            <li><i style="background: var(--female)" />Female <b>{{ s.female }}</b></li>
            <li v-if="s.unset"><i style="background: var(--border)" />Not set <b>{{ s.unset }}</b></li>
          </ul>
        </div>
      </section>

      <section class="panel chart">
        <h3 class="section-title">Age groups <small class="muted">living</small></h3>
        <BarChart :bars="s.ageGroups" />
      </section>

      <section class="panel chart wide">
        <h3 class="section-title">Age pyramid (living) <small class="muted">♂ left · ♀ right</small></h3>
        <ul class="pyramid">
          <li v-for="p in s.pyramid" :key="p.label">
            <b>{{ p.male }}</b><span class="half l"><i :style="{ width: `${(p.male / pmax) * 100}%`, background: 'var(--male)' }" /></span>
            <span class="bl">{{ p.label }}</span>
            <span class="half"><i :style="{ width: `${(p.female / pmax) * 100}%`, background: 'var(--female)' }" /></span><b>{{ p.female }}</b>
          </li>
        </ul>
      </section>

      <section class="panel chart">
        <h3 class="section-title">By generation <small class="muted">♂ / ♀</small></h3>
        <ul class="bars">
          <li v-for="g in s.generations" :key="g.label">
            <span class="bl">{{ g.label }}</span>
            <span class="track stack"><i :style="{ width: `${(g.male / gmax) * 50}%`, background: 'var(--male)' }" /><i :style="{ width: `${(g.female / gmax) * 50}%`, background: 'var(--female)' }" /></span>
            <b>{{ g.male + g.female }}</b>
          </li>
        </ul>
      </section>

      <section class="panel chart">
        <h3 class="section-title">Birthdays by month</h3>
        <BarChart :bars="s.birthMonths" />
      </section>

      <section class="panel chart">
        <h3 class="section-title">Marital status</h3>
        <BarChart :bars="s.marital" />
      </section>

      <section class="panel chart">
        <h3 class="section-title">Children per parent <small class="muted">avg {{ s.avgKids ?? '—' }}</small></h3>
        <BarChart :bars="s.kids" />
      </section>

      <section class="panel chart">
        <h3 class="section-title">Biggest families</h3>
        <BarChart :bars="s.topParents" />
        <p v-if="!s.topParents.length" class="muted">No parents yet</p>
      </section>

      <section class="panel chart">
        <h3 class="section-title">Born by decade</h3>
        <BarChart :bars="s.decades" />
        <p v-if="!s.decades.length" class="muted">No birth dates yet</p>
      </section>

      <section class="panel chart">
        <h3 class="section-title">Sibling age gap <small class="muted">avg {{ s.avgGap ?? '—' }} yrs</small></h3>
        <BarChart :bars="s.gaps" />
      </section>

      <section class="panel chart">
        <h3 class="section-title">Birth order</h3>
        <BarChart :bars="s.birthOrder" />
      </section>

      <section class="panel chart">
        <h3 class="section-title">Family growth <small class="muted">members by birth year</small></h3>
        <template v-if="s.growth.length > 1">
          <svg :viewBox="`-4 -4 ${GW + 8} ${GH + 8}`" class="growth" role="img" aria-label="Cumulative members by birth year"><path :d="growthPath" fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke" /></svg>
          <div class="growth-axis"><span>{{ s.growth[0]!.year }}</span><span>{{ s.growth[s.growth.length - 1]!.total }} by {{ s.growth[s.growth.length - 1]!.year }}</span></div>
        </template>
        <p v-else class="muted">Needs birth dates from at least two years</p>
      </section>

      <section class="panel chart wide">
        <h3 class="section-title">Birthday heatmap <small class="muted">month × day</small></h3>
        <div class="heat">
          <template v-for="(days, mo) in s.heat" :key="mo">
            <span class="bl">{{ MONTHS[mo]!.slice(0, 3) }}</span>
            <i v-for="(n, d) in days" :key="d" :title="n ? `${d + 1} ${MONTHS[mo]}: ${n}` : undefined" :style="{ opacity: n ? 0.25 + (0.75 * n) / heatMax : 1, background: n ? 'var(--accent)' : 'color-mix(in srgb, var(--border) 60%, transparent)' }" />
          </template>
        </div>
      </section>

      <section v-if="s.deceased" class="panel chart">
        <h3 class="section-title">Lifespan <small class="muted">avg {{ s.lifespan.avg ?? '—' }} yrs</small></h3>
        <BarChart :bars="s.lifespan.bars" />
        <small class="muted">
          <template v-if="s.lifespan.longest">Longest lived: {{ s.lifespan.longest.m.name }} ({{ s.lifespan.longest.ageAtDeath }}). </template>
          Based on {{ s.lifespan.known }} of {{ s.deceased }} deceased with both dates.
        </small>
      </section>

      <section class="panel chart">
        <h3 class="section-title">Profile completeness</h3>
        <BarChart :bars="completeness" :max="100" suffix="%" />
        <small class="muted">{{ s.withPhoto }} of {{ s.total }} have a photo</small>
      </section>
    </div>
  </ClientOnly>
</template>
