import { THREE, makeStage, ease, clamp, mix } from '../../sdk/stage3d.js'
import { text } from './text.js'

const H = 1.05
const WIDE = 5.6
const GOAL = 20 // 이만큼 쌓으면 천국 고리에 닿는다

const stage = makeStage({ fov: 30, light: [-9, 16, 7], area: 13, sun: 2.7, env: 0.72, ground: false })
const { scene, camera, key } = stage

// 층마다 색이 조금씩 바뀐다: 산호 → 노랑 → 민트 → 하늘 → 분홍
const ramp = ['#ff6a4d', '#ff9a3d', '#ffd23f', '#a8e05f', '#4fd6a0', '#4ac3f2', '#8fa2ff', '#ff9ad1', '#ff6a4d'].map((c) => new THREE.Color(c))
const colorAt = (i) => {
  const t = ((i / 3.2) % (ramp.length - 1))
  return ramp[Math.floor(t)].clone().lerp(ramp[Math.floor(t) + 1], t % 1)
}
const slab = (w, d, i) => {
  const m = new THREE.Mesh(
    new THREE.RoundedBoxGeometry(w, H, d, 4, Math.min(0.2, w / 2.2, d / 2.2)),
    new THREE.MeshPhysicalMaterial({ color: colorAt(i), roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
  )
  m.castShadow = m.receiveShadow = true
  return m
}

// 구름
const puff = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xbfe4ff, emissiveIntensity: 0.32 })
const cloud = (s) => {
  const g = new THREE.Group()
  const n = 6
  for (let i = 0; i < n; i++) {
    const r = (0.75 + Math.sin((i / (n - 1)) * Math.PI) * 0.95) * (0.85 + Math.random() * 0.3)
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), puff)
    b.position.set((i - (n - 1) / 2) * 1.12, r * 0.55, (Math.random() - 0.5) * 1.1)
    b.scale.y = 0.86
    g.add(b)
  }
  g.scale.setScalar(s)
  return g
}
const clouds = Array.from({ length: 16 }, (_, i) => {
  const c = cloud(0.7 + Math.random() * 1.1)
  // 카메라 기준으로 늘 탑 뒤에 떠 있게 한다: x 는 좌우, back 은 뒤로 물러난 거리
  c.userData = { x: (Math.random() - 0.5) * 30, back: 7 + Math.random() * 12, y: -9 + i * 3.1, v: (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.7) }
  scene.add(c)
  return c
})
const base = new THREE.Group()
for (let i = 0; i < 7; i++) {
  const c = cloud(1.15 + Math.random() * 0.4)
  const a = (i / 7) * Math.PI * 2
  c.position.set(Math.cos(a) * 4.6, -6.4 - Math.random() * 0.7, Math.sin(a) * 4.6)
  base.add(c)
}
scene.add(base)

const halo = new THREE.Mesh(new THREE.TorusGeometry(3.7, 0.36, 24, 90), new THREE.MeshPhysicalMaterial({ color: 0xffc928, roughness: 0.22, metalness: 0.35, clearcoat: 1, emissive: 0xffa800, emissiveIntensity: 0.45 }))
halo.rotation.x = Math.PI / 2
halo.castShadow = true
scene.add(halo)

const ringGeo = new THREE.RingGeometry(0.93, 1, 4, 1)
ringGeo.rotateZ(Math.PI / 4)
ringGeo.rotateX(-Math.PI / 2)
const rings = []

let tower = []
let scraps = []
let live = null
let combo = 0
let over = false
let overT = 0
let camY = 0
let goal = GOAL

const reset = () => {
  for (const t of [...tower, ...scraps.map((s) => s.mesh)]) scene.remove(t.isMesh ? t : t.mesh)
  for (const t of tower) scene.remove(t.mesh)
  if (live) scene.remove(live.mesh)
  tower = []
  scraps = []
  combo = 0
  over = false
  overT = 0
  goal = GOAL
  const m = slab(WIDE, WIDE, 0)
  m.scale.y = 5
  m.position.y = -H * 2.5
  scene.add(m)
  tower.push({ mesh: m, x: 0, z: 0, w: WIDE, d: WIDE })
  spawn()
}
const count = () => tower.length - 1
const spawn = () => {
  const top = tower.at(-1)
  const axis = tower.length % 2 ? 'x' : 'z'
  const mesh = slab(top.w, top.d, tower.length)
  mesh.position.set(top.x, count() * H + H / 2, top.z)
  scene.add(mesh)
  live = { mesh, axis, w: top.w, d: top.d, t: 0, speed: 1.05 + Math.min(count(), 30) * 0.028, from: tower.length % 4 < 2 ? -1 : 1 }
  live.mesh.position[axis] = top[axis] + live.from * 8
}

const nEl = document.getElementById('n')
const sayEl = document.getElementById('say')
let sayT = 9
let bump = 0
const say = (line) => { sayEl.textContent = line; sayT = 0 }

const drop = () => {
  if (over) return overT > 0.7 && reset()
  const top = tower.at(-1)
  const a = live.axis
  const size = a === 'x' ? 'w' : 'd'
  let off = live.mesh.position[a] - top[a]
  const perfect = Math.abs(off) < 0.24
  if (perfect) off = 0
  const keep = top[size] - Math.abs(off)
  if (keep <= 0.12) {
    scraps.push({ mesh: live.mesh, v: new THREE.Vector3(), w: new THREE.Vector3(a === 'z' ? 2 : 0, 0, a === 'x' ? -2 : 0).multiplyScalar(Math.sign(off)) })
    live = null
    over = true
    say(text.fell(count()))
    heaven.tone(300, { to: 60, decay: 0.8, gain: 0.3, type: 'sawtooth' })
    heaven.end({ floors: count() })
    return
  }
  scene.remove(live.mesh)
  const next = { x: top.x, z: top.z, w: top.w, d: top.d }
  next[a] = top[a] + off / 2
  next[size] = keep
  if (perfect && ++combo >= 4) next[size] = Math.min(WIDE, keep + 0.35)
  if (!perfect) combo = 0
  const m = slab(next.w, next.d, tower.length)
  m.position.set(next.x, live.mesh.position.y, next.z)
  scene.add(m)
  tower.push({ mesh: m, ...next, squash: 1 })
  bump = 1

  if (perfect) {
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide }))
    ring.position.set(next.x, m.position.y - H / 2 + 0.03, next.z)
    scene.add(ring)
    rings.push({ ring, t: 0, w: next.w, d: next.d })
    if (combo > 1) say(text.snap(combo))
    const f = 392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(combo, 10)] / 12)
    heaven.tone(f, { type: 'triangle', decay: 0.6, gain: 0.3, echo: 0.8 })
    heaven.tone(f * 2, { decay: 0.4, gain: 0.1, echo: 0.8 })
    heaven.buzz(8)
  } else {
    const cut = Math.abs(off)
    const scrap = slab(a === 'x' ? cut : next.w, a === 'z' ? cut : next.d, tower.length - 1)
    scrap.position.set(next.x, m.position.y, next.z)
    scrap.position[a] = top[a] + Math.sign(off) * (top[size] / 2 + cut / 2)
    scene.add(scrap)
    scraps.push({ mesh: scrap, v: new THREE.Vector3(a === 'x' ? Math.sign(off) * 1.6 : 0, 0.5, a === 'z' ? Math.sign(off) * 1.6 : 0), w: new THREE.Vector3(a === 'z' ? Math.sign(off) * 2.6 : 0, 0, a === 'x' ? -Math.sign(off) * 2.6 : 0) })
    heaven.tone(196, { type: 'triangle', decay: 0.22, gain: 0.35 })
    heaven.noise({ freq: 1500, gain: 0.14, decay: 0.09 })
  }
  if (count() === goal) {
    say(text.goal)
    goal += GOAL
    stage.shake(0.5)
    ;[523, 659, 784, 1047, 1319, 1568].forEach((f, i) => heaven.tone(f, { type: 'triangle', delay: i * 0.06, decay: 0.9, gain: 0.18, echo: 1 }))
  }
  spawn()
}

let size = 1
stage.fit((w, h) => { size = clamp((w / h) / 0.53, 0.75, 1.5) })

heaven.loop((dt, t) => {
  if (live) {
    live.t += dt * live.speed
    const top = tower.at(-1)
    live.mesh.position[live.axis] = top[live.axis] + live.from * Math.cos(live.t * 1.9) * 8
  }
  for (const s of scraps) {
    s.v.y -= 24 * dt
    s.mesh.position.addScaledVector(s.v, dt)
    s.mesh.rotation.x += s.w.x * dt
    s.mesh.rotation.z += s.w.z * dt
  }
  scraps = scraps.filter((s) => s.mesh.position.y > camY - 40 || (scene.remove(s.mesh), false))
  for (const r of rings) {
    r.t += dt / 0.5
    const k = ease.out(clamp(r.t))
    r.ring.scale.set((r.w / 1.4142) * (1 + k * 0.62), 1, (r.d / 1.4142) * (1 + k * 0.62))
    r.ring.material.opacity = 1 - clamp(r.t)
    if (r.t >= 1) scene.remove(r.ring)
  }
  while (rings[0]?.t >= 1) rings.shift()
  const last = tower.at(-1)
  if (last.squash) {
    last.squash = Math.max(0, last.squash - dt * 5)
    last.mesh.scale.y = 1 - 0.22 * Math.sin(last.squash * Math.PI)
  }

  if (over) overT += dt
  const goalY = count() * H
  camY += (goalY - camY) * Math.min(1, dt * 4.5)
  const back = over ? mix(1, 1.5, ease.out(clamp(overT / 0.9))) : 1
  const d = (37 / size) * back
  const look = camY - (over ? goalY * 0.3 * ease.out(clamp(overT / 0.9)) : 0) - 2.4
  camera.position.set(d * 0.62, look + d * 0.6, d * 0.66)
  camera.lookAt(0, look, 0)
  key.position.set(-9, camY + 16, 7)
  key.target.position.set(0, camY - 1, 0)

  halo.position.set(0, Math.max(goal * H + 1.6, camY + 3.2) + Math.sin(t * 1.7) * 0.14, 0)
  halo.visible = goal * H - camY < 12
  halo.rotation.z = t * 0.4
  for (const c of clouds) {
    const u = c.userData
    u.x += u.v * dt
    if (Math.abs(u.x) > 17) u.v *= -1
    if (u.y < camY - 17) u.y += 49
    if (u.y > camY + 34) u.y -= 49
    c.position.set(u.x * 0.73 - u.back * 0.68, u.y, -u.x * 0.68 - u.back * 0.73)
  }

  nEl.textContent = count()
  bump = Math.max(0, bump - dt * 5)
  nEl.style.transform = `scale(${1 + 0.16 * Math.sin(bump * Math.PI)})`
  sayT += dt
  const k = clamp(sayT / 0.2)
  sayEl.style.opacity = sayT < 0.9 || over ? k : clamp(1 - (sayT - 0.9) * 5)
  sayEl.style.transform = `scale(${0.6 + 0.4 * ease.back(k)})`
  // 오를수록 하늘 위쪽이 옅은 노을빛으로 바뀐다
  const up = clamp(camY / (GOAL * H))
  document.body.style.background = `linear-gradient(rgb(${mix(74, 255, up)}, ${mix(178, 214, up)}, ${mix(247, 190, up)}), #7fd0ff 82%)`
  stage.draw(dt)
})
heaven.pointer({ down: drop })
reset()
window.probe = () => ({ off: live ? live.mesh.position[live.axis] - tower.at(-1)[live.axis] : null, n: count(), over })
heaven.ready()
