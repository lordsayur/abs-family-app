<script setup lang="ts">
import * as THREE from 'three'

/**
 * The jar, the papers and the hand. Hold to open the hand, drag to move it, release to grab one paper.
 * `count` = papers lying in the jar (not the one in the hand); `held` = a paper is in the hand.
 * The page decides who the paper belongs to, so the pick stays fair: papers are only drawn, not tied to names.
 */
const props = defineProps<{ count: number; held: boolean; disabled?: boolean }>()
const emit = defineEmits<{ grabbed: []; released: [] }>()
const host = ref<HTMLDivElement>()
const zone = ref<HTMLDivElement>() // only this column reacts to the hand; touches beside it scroll the page

const R = 2, H = 3.6, WALL = R - 0.3, FLOOR = 0.12, MAX_PAPERS = 120
const HOME = new THREE.Vector3(0, H + 2.7, 0.3)
const TIP = -1.45 // fingertips below the wrist

type Phase = 'idle' | 'holding' | 'diving' | 'grabbing' | 'lifting'
interface Paper { mesh: THREE.Mesh; v: THREE.Vector3; rest: number; spin: number }

// bunting along a sagging string, and confetti that drifts down behind the jar
const FLAG_COLORS = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#b197fc']
const FLAGS = Array.from({ length: 11 }, (_, i) => {
  const t = (i + 0.5) / 11, x = t * 100, y = (1 - t) ** 2 * 3 + 2 * (1 - t) * t * 17 + t ** 2 * 3 + 0.2
  return `${x - 3.2},${y} ${x + 3.2},${y} ${x},${y + 6.5}`
})
const CONFETTI = Array.from({ length: 22 }, (_, i) => ({
  i, style: { left: `${(i * 37) % 100}%`, background: FLAG_COLORS[i % 5], animationDuration: `${5 + (i % 5)}s`, animationDelay: `${-(i * 0.9) % 7}s` },
}))
let dispose = () => {}
let autoDraw = () => {}
let sync = () => {}
let setHeld = () => {}
defineExpose({ draw: () => autoDraw() })
watch(() => props.count, () => sync())
watch(() => props.held, () => setHeld())

onMounted(() => {
  const el = host.value!
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  el.appendChild(renderer.domElement)
  Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', position: 'relative', zIndex: '1' })
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xffd9b8, 2.1))
  const sun = new THREE.DirectionalLight(0xffffff, 2.2)
  sun.position.set(3, 8, 6)
  scene.add(sun)

  // jar: open-top glass, a bit of rim and base
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false })
  const profile = [[0, 0], [R * 0.82, 0], [R * 0.96, 0.18], [R, 0.6], [R, H * 0.86], [R * 0.97, H]].map(([x, y]) => new THREE.Vector2(x, y))
  const jar = new THREE.Mesh(new THREE.LatheGeometry(profile, 56), glass)
  jar.renderOrder = 2
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.97, 0.09, 12, 56), new THREE.MeshStandardMaterial({ color: 0xf2b632, metalness: 0.6, roughness: 0.3 }))
  rim.rotation.x = Math.PI / 2
  rim.position.y = H
  rim.renderOrder = 2
  const shine = new THREE.Mesh(new THREE.PlaneGeometry(0.18, H * 0.7), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false }))
  shine.position.set(-R * 0.72, H * 0.5, R * 0.7)
  shine.rotation.y = -0.75
  shine.renderOrder = 3
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(R * 1.15, 40), new THREE.MeshBasicMaterial({ color: 0x7a3b5a, transparent: true, opacity: 0.22 }))
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -0.02
  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.01, R * 1.01, 0.3, 56, 1, true), new THREE.MeshStandardMaterial({ color: 0xe63960, roughness: 0.5, side: THREE.DoubleSide }))
  ribbon.position.y = H - 0.55
  scene.add(jar, rim, shine, shadow, ribbon)

  // papers
  const paperGeo = new THREE.BoxGeometry(0.7, 0.03, 0.46)
  const paperMats = [0xff6b6b, 0xffd166, 0x2fd6a3, 0x4cc9f0, 0xff8fab, 0xffa94d, 0xb197fc, 0xfffdf5].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 }))
  const papers: Paper[] = []
  const pileH = () => Math.min(2.6, 0.3 + papers.length * 0.014)
  const newPaper = (at?: THREE.Vector3): Paper => {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * WALL
    const mesh = new THREE.Mesh(paperGeo, paperMats[Math.floor(Math.random() * paperMats.length)])
    const rest = FLOOR + Math.random() * pileH()
    mesh.position.copy(at ?? new THREE.Vector3(Math.cos(a) * r, rest, Math.sin(a) * r))
    mesh.rotation.set((Math.random() - 0.5) * 0.9, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.9)
    scene.add(mesh)
    return { mesh, v: new THREE.Vector3(), rest, spin: 0 }
  }
  const drop = (p: Paper) => { scene.remove(p.mesh); papers.splice(papers.indexOf(p), 1) }

  // hand: origin at the wrist, fingers point down, back of the hand faces the camera
  const skin = new THREE.MeshStandardMaterial({ color: 0xe3b08c, roughness: 0.65 })
  const cloth = new THREE.MeshStandardMaterial({ color: 0xd7263d, roughness: 0.8 })
  const hand = new THREE.Group()
  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, parent: THREE.Object3D = hand) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.y = y
    parent.add(m)
    return m
  }
  // the arm hangs from a fixed shoulder above the view, so it bends toward the hand instead of swinging around the wrist
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.42, 1, 24), cloth)
  const shoulder = new THREE.Vector3(0, HOME.y + 9, -0.5)
  part(new THREE.CylinderGeometry(0.3, 0.33, 0.5, 20), skin, -0.05)
  part(new THREE.CylinderGeometry(0.5, 0.5, 0.24, 24), new THREE.MeshStandardMaterial({ color: 0xf2b632, metalness: 0.6, roughness: 0.3 }), 0.28)
  part(new THREE.BoxGeometry(0.86, 0.85, 0.3), skin, -0.55)
  const joint = (parent: THREE.Object3D, x: number, y: number) => {
    const g = new THREE.Group()
    g.position.set(x, y, 0)
    parent.add(g)
    return g
  }
  const finger = (x: number, y: number, len: number, r: number) => {
    const a = joint(hand, x, y), b = joint(a, 0, -len)
    for (const [g, l] of [[a, len], [b, len * 0.85]] as const) part(new THREE.CapsuleGeometry(r, l - r * 1.2, 4, 10), skin, -l / 2, g)
    return [a, b] as const
  }
  const fingers = [-0.31, -0.1, 0.11, 0.31].map((x, i) => finger(x, -0.95, [0.5, 0.56, 0.52, 0.4][i]!, [0.095, 0.1, 0.095, 0.08][i]!))
  const thumb = finger(0.47, -0.45, 0.4, 0.11)
  scene.add(hand, arm)

  const paperPoint = new THREE.Vector3() // where the paper sits relative to the wrist when carried
  paperPoint.set(0, TIP - 0.05, 0.12)
  let carried: THREE.Mesh | null = null
  const carry = (mesh: THREE.Mesh) => {
    carried = mesh
    mesh.scale.setScalar(1.6)
    mesh.rotation.set(1.1, 0.1, 0.1)
    scene.add(mesh)
  }

  // state
  let phase: Phase = 'idle'
  let curl = 0.55, curlTo = 0.55
  const target = HOME.clone()
  const pointer = new THREE.Vector3()
  const vel = new THREE.Vector3()
  const prev = new THREE.Vector3()
  let aimed: Paper | null = null, clock = 0
  hand.position.copy(HOME)
  prev.copy(HOME)

  const tip = () => hand.position.clone().add(new THREE.Vector3(0, TIP, 0))
  const inJar = (x: number, tipY: number) => tipY < H && Math.abs(x) < WALL - 0.3
  const clampTarget = (t: THREE.Vector3) => {
    t.x = THREE.MathUtils.clamp(t.x, -R * 1.5, R * 1.5)
    const limit = WALL - 0.55
    // already inside: the wall stops the hand sideways, it must not pop back out. Outside: the rim stops it going down.
    if (hand.position.y + TIP < H - 0.1) t.x = THREE.MathUtils.clamp(t.x, -limit, limit)
    else if (Math.abs(t.x) > limit) t.y = Math.max(t.y, H + 0.15 - TIP)
    t.y = THREE.MathUtils.clamp(t.y, FLOOR + 0.3 - TIP, HOME.y + 1.2)
    t.z = 0.2
  }

  const grabAt = (p: Paper) => { aimed = p; phase = 'grabbing'; clock = 0; curlTo = 0.2 }
  const release = () => {
    if (props.disabled) { phase = 'idle'; return }
    const t = tip()
    if (!inJar(t.x, t.y) || !papers.length) { phase = 'idle'; return }
    const p = papers.reduce((best, q) => (q.mesh.position.distanceTo(t) < best.mesh.position.distanceTo(t) ? q : best))
    grabAt(p)
  }
  autoDraw = () => {
    if (phase !== 'idle' || carried || props.disabled || !papers.length) return
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (WALL - 0.7)
    target.set(Math.cos(a) * r, FLOOR + 1.4 + Math.random() * pileH() - TIP - 1.4, 0.2)
    phase = 'diving'; clock = 0; curlTo = 0
  }
  setHeld = () => {
    if (props.held && !carried) { const p = newPaper(); drop(p); carry(p.mesh); curlTo = 0.75 }
    else if (!props.held && carried) { scene.remove(carried); carried = null; curlTo = 0.55 } // revealed or marked absent
  }
  sync = () => {
    const want = Math.min(props.count, MAX_PAPERS)
    while (papers.length < want) papers.push(newPaper(carried ? undefined : new THREE.Vector3((Math.random() - 0.5) * 1.2, H + 1 + Math.random(), (Math.random() - 0.5) * 1.2)))
    while (papers.length > want) drop(papers.find((p) => p !== aimed) ?? papers[0]!)
  }
  // initial fill at rest, without the fall
  for (let i = 0; i < Math.min(props.count, MAX_PAPERS); i++) papers.push(newPaper())
  if (props.held) { const p = newPaper(); drop(p); carry(p.mesh); curl = curlTo = 0.75 }

  // pointer
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), ndc = new THREE.Vector2()
  const aim = (e: PointerEvent) => {
    const b = renderer.domElement.getBoundingClientRect()
    ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    if (ray.ray.intersectPlane(plane, pointer)) { target.copy(pointer); target.y -= TIP * 0.6 + 0.3; clampTarget(target) }
  }
  const down = (e: PointerEvent) => {
    if (phase === 'grabbing' || phase === 'lifting' || phase === 'diving') return
    zone.value!.setPointerCapture(e.pointerId)
    if (carried) { // let go: the paper falls back into the jar and the draw can be tried again
      const p: Paper = { mesh: carried, v: new THREE.Vector3(), rest: FLOOR + Math.random() * pileH(), spin: 0 }
      carried.scale.setScalar(1)
      papers.push(p)
      carried = null
      emit('released')
    }
    phase = 'holding'; curlTo = 0
    aim(e)
  }
  const move = (e: PointerEvent) => { if (phase === 'holding') aim(e) }
  const up = () => { if (phase === 'holding') { release() } }
  const dom = zone.value!
  dom.addEventListener('pointerdown', down)
  dom.addEventListener('pointermove', move)
  dom.addEventListener('pointerup', up)
  dom.addEventListener('pointercancel', up)
  dom.addEventListener('contextmenu', (e) => e.preventDefault())
  const canvas = renderer.domElement

  const resize = () => {
    const w = el.clientWidth || 1, h = el.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const dist = Math.max(8.6 / 2 / t, 6.4 / 2 / (t * camera.aspect))
    camera.position.set(0, 5.2, dist)
    camera.lookAt(0, 3.7, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const edge = new THREE.Vector3(R * 1.15, H / 2, 0).project(camera).x // jar plus room for the hand, in screen terms
    const z = zone.value!.style
    z.width = `${Math.min(100, edge * 100)}%`
    z.left = `${Math.max(0, 50 - edge * 50)}%`
  }
  const ro = new ResizeObserver(resize)
  ro.observe(el)
  resize()

  const settle = (dt: number) => {
    const t = tip(), stir = (phase === 'holding' || phase === 'diving') && t.y < H + 0.2, speed = vel.length(), f = dt * 60
    for (const p of papers) {
      const m = p.mesh, dx = m.position.x - t.x, dy = m.position.y - t.y
      // the hand sweeps the whole depth of the jar like a spoon: slips beside it are carried along, and sideways motion turns
      // the pile into a whirlpool (front moves with the hand, back against it) while flicking slips up and spinning them
      if (stir && Math.abs(dx) < 1.4 && dy > -0.8 && dy < 1.6) {
        const k = 1 - Math.abs(dx) / 1.4, r = Math.hypot(m.position.x, m.position.z) || 1
        p.v.addScaledVector(vel, k * 0.08 * f)
        p.v.x += (-m.position.z / r) * -vel.x * k * 0.35 * f
        p.v.z += (m.position.x / r) * -vel.x * k * 0.35 * f
        p.v.y += k * speed * 0.12 * f * (0.5 + Math.random())
        p.spin += (Math.random() - 0.5) * k * speed * 2.5 * f
      }
      p.v.y -= 14 * dt
      // slips slide back toward the middle of the pile, and lying ones grip the floor, so they never end up stuck along the wall
      const rr = Math.hypot(m.position.x, m.position.z) / WALL
      p.v.x -= m.position.x * rr * 2.2 * dt
      p.v.z -= m.position.z * rr * 2.2 * dt
      if (m.position.y <= p.rest + 0.05) { const g = Math.max(0, 1 - 6 * dt); p.v.x *= g; p.v.z *= g }
      p.v.multiplyScalar(Math.max(0, 1 - 2.2 * dt))
      m.position.addScaledVector(p.v, dt)
      if (m.position.y < p.rest) { m.position.y = p.rest; p.v.y *= -0.15; p.v.x *= 0.85; p.v.z *= 0.85 }
      const r = Math.hypot(m.position.x, m.position.z)
      if (r > WALL) { m.position.x *= WALL / r; m.position.z *= WALL / r }
      m.rotation.y += p.spin * dt
      p.spin *= Math.max(0, 1 - 4 * dt)
      m.rotation.x += (Math.sin(m.position.x * 3) * 0.3 - m.rotation.x) * Math.min(1, 2 * dt)
      m.rotation.z += (Math.cos(m.position.z * 3) * 0.3 - m.rotation.z) * Math.min(1, 2 * dt)
    }
  }

  let raf = 0, last = performance.now()
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.033, (now - last) / 1000)
    last = now
    clock += dt

    const lam = { idle: 5, holding: 14, diving: 6, grabbing: 7, lifting: 4 }[phase]
    if (phase === 'idle' || phase === 'lifting') target.copy(HOME)
    if (phase === 'grabbing' && aimed) target.set(aimed.mesh.position.x, aimed.mesh.position.y - TIP + 0.05, aimed.mesh.position.z)
    hand.position.lerp(target, 1 - Math.exp(-lam * dt))
    vel.copy(hand.position).sub(prev).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 12)
    prev.copy(hand.position)

    if (phase === 'diving' && (hand.position.distanceTo(target) < 0.15 || clock > 1.6)) release()
    if (phase === 'grabbing' && aimed) {
      if (clock > 0.5 && (tip().distanceTo(aimed.mesh.position) < 0.35 || clock > 2)) { // the timeout keeps a blocked hand from hanging
        curlTo = 0.8
        if (!papers.includes(aimed)) { aimed = null; phase = 'idle' } else {
          drop(aimed)
          carry(aimed.mesh)
          aimed = null
          phase = 'lifting'; clock = 0
          emit('grabbed')
        }
      } else if (clock > 0.5 && !papers.includes(aimed)) { aimed = null; phase = 'idle' }
      else if (clock > 0.25) curlTo = 0.75
    }
    if (phase === 'lifting' && hand.position.distanceTo(HOME) < 0.06) { phase = 'idle'; curlTo = 0.75 }
    if (phase === 'idle' && !carried) curlTo = 0.55

    // fingers: curl 0 = open and spread, 1 = fist
    curl += (curlTo - curl) * Math.min(1, 12 * dt)
    fingers.forEach(([a, b], i) => {
      a.rotation.x = THREE.MathUtils.lerp(-0.15, 1.35, curl)
      b.rotation.x = THREE.MathUtils.lerp(-0.05, 1.5, curl)
      a.rotation.z = (i - 1.5) * 0.16 * (1 - curl)
    })
    thumb[0].rotation.z = THREE.MathUtils.lerp(0.9, 0.1, curl)
    thumb[0].rotation.x = THREE.MathUtils.lerp(0, 0.9, curl)
    thumb[1].rotation.x = curl * 0.5
    hand.rotation.z += (THREE.MathUtils.clamp(-vel.x * 0.025, -0.25, 0.25) - hand.rotation.z) * Math.min(1, 8 * dt)

    const wrist = hand.position.clone().add(new THREE.Vector3(0, 0.2, 0)), dir = wrist.clone().sub(shoulder)
    arm.position.copy(shoulder).addScaledVector(dir, 0.5)
    arm.scale.y = dir.length()
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize())
    if (carried) {
      carried.position.copy(hand.position).add(paperPoint)
    }
    settle(dt)
    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(frame)

  dispose = () => {
    cancelAnimationFrame(raf)
    ro.disconnect()
    scene.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    renderer.dispose()
    canvas.remove()
  }
})
onBeforeUnmount(() => dispose())
</script>

<template>
  <div ref="host" class="jar" role="img" aria-label="A glass jar of paper slips with a hand above it. Press and hold to open the hand, drag it into the jar and let go to grab a slip.">
    <svg class="bunting" viewBox="0 0 100 24" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <path d="M-2,3 Q50,17 102,3" fill="none" stroke="#a0537a" stroke-width=".4" />
      <polygon v-for="(f, i) in FLAGS" :key="i" :points="f" :fill="FLAG_COLORS[i % FLAG_COLORS.length]" />
    </svg>
    <span v-for="c in CONFETTI" :key="c.i" class="conf" :style="c.style" aria-hidden="true" />
    <div ref="zone" class="zone" />
  </div>
</template>

<style scoped>
.zone { position: absolute; top: 0; bottom: 0; z-index: 2; touch-action: none; }
.jar { position: relative; overflow: hidden; width: 100%; height: min(70vh, 560px); min-height: 380px; border-radius: var(--radius); background: radial-gradient(ellipse at 50% 100%, #fff4c9 0%, transparent 60%), linear-gradient(180deg, #ffe08a 0%, #ffb4c8 52%, #b9a4ff 100%); box-shadow: inset 0 0 0 3px #fff8, 0 8px 24px #b9a4ff55; cursor: grab; user-select: none; -webkit-user-select: none; }
.bunting { position: absolute; inset: 0 0 auto; width: 100%; height: 22%; pointer-events: none; }
.conf { position: absolute; top: -8%; width: 8px; height: 14px; border-radius: 2px; opacity: .85; pointer-events: none; animation: fall linear infinite; }
@keyframes fall { to { transform: translateY(640px) rotate(540deg); } }
@media (prefers-reduced-motion: reduce) { .conf { animation: none; top: 40%; } }
</style>
