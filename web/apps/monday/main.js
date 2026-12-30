import RAPIER from '../../vendor/rapier.js'
import { THREE, makeStage, ease, clamp } from '../../sdk/stage3d.js'
import { toCells } from './letters.js'
import { text } from './text.js'

await RAPIER.init()
const LAYERS = 2
const MAX = 1200

const stage = makeStage({ fov: 26, light: [-16, 44, 40], area: 36, shade: 0.3, shadeColor: 0xa03200, sun: 3.3, env: 0.42 })
const { scene, camera } = stage

let world
let bricks = []
let balls = []
let wordAt = 0
let throws = 0
let slow = 1
let slowFor = 0
let finished = false
let sinceDone = 0
let dropIn = 0
let height = 50
let wide = 17
let big = 1 // 낱말이 넓으면 공과 한 방의 크기도 그만큼 키운다

const box = new THREE.InstancedMesh(
  new THREE.RoundedBoxGeometry(0.98, 0.98, 0.98, 3, 0.13),
  new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
  MAX,
)
box.castShadow = box.receiveShadow = true
box.frustumCulled = false
scene.add(box)

const ballGeo = new THREE.SphereGeometry(2.7, 48, 32)
const ballMat = new THREE.MeshPhysicalMaterial({ color: 0x17141f, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 })
const colors = ['#ff3605', '#ff430f', '#f52f00', '#ff4d18'].map((c) => new THREE.Color(c))

const build = async (word) => {
  const cells = await toCells(word)
  if (!cells.length) return false
  world?.free()
  world = new RAPIER.World({ x: 0, y: -42, z: 0 })
  world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0).setFriction(0.9))
  for (const b of balls) scene.remove(b.mesh)
  balls = []
  bricks = []
  for (const c of cells) {
    for (let l = 0; l < LAYERS && bricks.length < MAX; l++) {
      const p = { x: c.x, y: c.y + 0.5, z: (l - (LAYERS - 1) / 2) }
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(p.x, p.y, p.z))
      world.createCollider(RAPIER.ColliderDesc.cuboid(0.48, 0.48, 0.48).setDensity(1).setFriction(0.65).setRestitution(0.18), body)
      bricks.push({ body, home: p, loose: false, tint: colors[(Math.random() * colors.length) | 0] })
    }
  }
  bricks.forEach((b, i) => box.setColorAt(i, b.tint))
  box.count = bricks.length
  if (box.instanceColor) box.instanceColor.needsUpdate = true
  height = Math.max(...cells.map((c) => c.y)) + 1
  wide = Math.max(...cells.map((c) => c.x)) * 2 + 1
  big = Math.max(17, wide) / 17
  throws = 0
  finished = false
  sinceDone = 0
  frame()
  return true
}

// 화면에 글자 탑 전체가 들어오게 카메라를 놓는다
const frame = () => {
  const w = innerWidth
  const h = innerHeight
  const half = Math.tan((camera.fov * Math.PI) / 360)
  const needH = (height * 1.34) / 2 / half
  const needW = (Math.max(17, wide) * 1.36) / 2 / half / (w / h)
  const d = Math.max(needH, needW)
  camera.position.set(d * 0.4, height * 0.62, d * 0.9)
  camera.lookAt(0, height * 0.47, 0)
  camera.updateMatrixWorld()
}
stage.fit(frame)

const release = (b, vx = 0, vy = 0, vz = 0) => {
  if (b.loose) return
  b.loose = true
  b.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true)
  b.body.setLinvel({ x: vx, y: vy, z: vz }, true)
  b.body.setAngvel({ x: (Math.random() - 0.5) * 14, y: (Math.random() - 0.5) * 14, z: (Math.random() - 0.5) * 14 }, true)
}

// 바닥까지 이어지지 않은 덩어리는 떨어진다
const collapse = () => {
  const held = bricks.filter((b) => !b.loose)
  const key = (x, y) => `${Math.round(x * 2)},${Math.round(y * 2)}`
  const map = new Map()
  for (const b of held) {
    const k = key(b.home.x, b.home.y)
    map.set(k, [...(map.get(k) ?? []), b])
  }
  const seen = new Set()
  const queue = held.filter((b) => b.home.y < 1.2)
  queue.forEach((b) => seen.add(b))
  while (queue.length) {
    const b = queue.pop()
    for (let dy = -2.5; dy <= 2.5; dy += 0.5) for (let dx = -1; dx <= 1; dx++) {
      for (const n of map.get(key(b.home.x + dx, b.home.y + dy)) ?? []) if (!seen.has(n)) { seen.add(n); queue.push(n) }
    }
  }
  for (const b of held) if (!seen.has(b)) release(b, (Math.random() - 0.5) * 1.5, 0, (Math.random() - 0.5) * 2.5)
}

const ray = new THREE.Raycaster()
const wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1)
const throwAt = (px, py) => {
  if (dropIn > 0) return
  ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2), camera)
  const aim = ray.ray.intersectPlane(wall, new THREE.Vector3())
  if (!aim) return
  aim.x = clamp(aim.x, -wide / 2 - 0.5, wide / 2 + 0.5)
  aim.y = clamp(aim.y, 2.5, height)
  const from = camera.position.clone().multiplyScalar(0.72).add(new THREE.Vector3(0, -height * 0.12, 0))
  const fly = 0.3
  const v = aim.clone().sub(from).divideScalar(fly)
  v.y += (42 * fly) / 2
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(from.x, from.y, from.z).setLinvel(v.x, v.y, v.z).setCcdEnabled(true).setAngvel({ x: -9, y: 2, z: 1 }))
  world.createCollider(RAPIER.ColliderDesc.ball(2.7 * big).setDensity(9).setRestitution(0.15).setFriction(0.6), body)
  const mesh = new THREE.Mesh(ballGeo, ballMat)
  mesh.castShadow = true
  mesh.scale.setScalar(big)
  scene.add(mesh)
  balls.push({ body, mesh, hit: false, dir: v.clone().normalize() })
  if (balls.length > 6) {
    const old = balls.shift()
    scene.remove(old.mesh)
    world.removeRigidBody(old.body)
  }
  throws++
  heaven.noise({ freq: 700, q: 0.6, gain: 0.12, decay: 0.28, attack: 0.05 })
}

const impact = (ball) => {
  const p = ball.body.translation()
  const reach = 8.2 * big // 공 한 방이 닿는 거리
  let n = 0
  for (const b of bricks) {
    if (b.loose) continue
    const dx = b.home.x - p.x
    const dy = b.home.y - p.y
    const dz = b.home.z - p.z
    const d = Math.hypot(dx, dy)
    if (d > reach) continue
    const k = (1 - d / reach) ** 0.8
    const s = 1 / (d + 0.6)
    const r = () => 0.65 + Math.random() * 0.7
    release(b, dx * s * 26 * k * r(), (dy * s * 24 + 11) * k * r(), (dz * 3 - 13 * k) * r() + (Math.random() < 0.34 ? 46 * k * r() : 0))
    n++
  }
  if (!n) return
  ball.hit = true
  slow = 0.16
  slowFor = 0.42
  stage.shake(1.5)
  heaven.buzz(30)
  heaven.tone(95, { to: 34, decay: 0.5, gain: 0.75, type: 'sine' })
  heaven.noise({ filter: 'lowpass', freq: 1900, gain: 0.5, decay: 0.42, echo: 0.6 })
  for (let i = 0; i < 9; i++) heaven.tone(500 + Math.random() * 900, { type: 'triangle', delay: 0.05 + i * 0.045 + Math.random() * 0.03, decay: 0.09, gain: 0.07 })
  setTimeout(collapse, 130)
}

const sayEl = document.getElementById('say')
let sayT = 9
const say = (line) => { sayEl.textContent = line; sayT = 0 }

const m = new THREE.Matrix4()
const q = new THREE.Quaternion()
const v = new THREE.Vector3()
const one = new THREE.Vector3(1, 1, 1)
let carry = 0
let light = false
heaven.onQuality((q) => {
  if (light === (light = q > 0) || !light) return
  // 폰에서는 물리 계산을 절반만 하고, 수백 개나 되는 벽돌의 둥근 모서리도 단순하게 깎는다
  box.geometry.dispose()
  box.geometry = new THREE.RoundedBoxGeometry(0.98, 0.98, 0.98, 1, 0.13)
})

heaven.loop((dt) => {
  if (!world) return
  if (slowFor > 0) slowFor -= dt
  else slow += (1 - slow) * Math.min(1, dt * 3.2)
  if (dropIn > 0) dropIn = Math.max(0, dropIn - dt)
  carry = Math.min(carry + dt * slow, 1 / 30) // 버거운 폰에서는 밀린 계산을 쌓지 않고 천천히 흐르게 둔다
  const H = light ? 1 / 60 : 1 / 120
  world.timestep = H
  while (carry >= H) {
    carry -= H
    world.step()
    for (const b of balls) if (!b.hit && b.body.translation().z < 1.7 + 2.7 * big) impact(b)
  }

  let left = 0
  for (const [i, b] of bricks.entries()) {
    if (b.loose) {
      const t = b.body.translation()
      const r = b.body.rotation()
      const s = finished ? clamp(1.35 - sinceDone * 1.1 + (i % 17) * 0.018) : 1
      m.compose(v.set(t.x, t.y, t.z), q.set(r.x, r.y, r.z, r.w), one.setScalar(s))
    } else {
      left++
      const k = dropIn > 0 ? 1 - ease.bounce(clamp(1 - dropIn / 0.8 - b.home.y * 0.0016)) : 0
      m.compose(v.set(b.home.x, b.home.y + k * 70, b.home.z), q.identity(), one.setScalar(1))
    }
    box.setMatrixAt(i, m)
  }
  box.instanceMatrix.needsUpdate = true
  for (const b of balls) {
    b.mesh.position.copy(b.body.translation())
    b.mesh.quaternion.copy(b.body.rotation())
  }

  if (!finished && bricks.length && left / bricks.length < 0.1) {
    finished = true
    collapse()
    for (const b of bricks) release(b, 0, 6, 0)
    say(text.done(current.replaceAll('|', ''), throws))
    ;[523, 659, 784, 1047].forEach((f, i) => heaven.tone(f, { type: 'triangle', delay: i * 0.075, decay: 0.4, gain: 0.2, echo: 0.6 }))
    heaven.end({ throws })
  }
  if (finished) {
    sinceDone += dt
    if (sinceDone > 1.7) next(text.words[++wordAt % text.words.length])
  }
  sayT += dt
  const k = clamp(sayT / 0.28)
  sayEl.style.opacity = sayT < 1.7 ? k : clamp(1 - (sayT - 1.7) * 5)
  sayEl.style.transform = `scale(${0.6 + 0.4 * ease.back(k)})`
  stage.draw(dt)
})

let current = text.words[0]
let busy = false
const next = async (word) => {
  if (busy) return
  busy = true
  if (await build(word)) {
    current = word
    dropIn = 0.8
    setTimeout(() => { stage.shake(0.8); heaven.tone(80, { to: 40, decay: 0.3, gain: 0.5 }) }, 300)
  }
  busy = false
}

const input = document.getElementById('word')
input.placeholder = text.other
input.ariaLabel = text.label
input.onchange = () => {
  const w = input.value.trim()
  input.value = ''
  input.blur()
  if (w) next(w)
}
heaven.pointer({ up: (x, y, id, cancelled) => !cancelled && !finished && throwAt(x, y) })

await build(current)
window.probe = () => ({ height, throws, finished, left: bricks.filter((b) => !b.loose).length, total: bricks.length })
heaven.ready()
