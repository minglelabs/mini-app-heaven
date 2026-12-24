// 공이 블록을 부수는 장면을 물리 엔진(앱과 같은 Rapier)으로 미리 계산한다.
//   node promo/sim/smash.mjs monday   →  promo/work/<언어>/sim/monday.f32 (프레임 × 물체 × 위치3+회전4) 와 .json
// 좌표는 Blender 와 같다: x 오른쪽, y 안쪽, z 위. 마지막 물체가 공이다.
import RAPIER from '@dimforge/rapier3d-compat'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const FILM = process.env.FILM ?? 'en'
const KO = FILM === 'ko'
const WORK = `promo/work/${FILM}`
const cells = JSON.parse(await readFile(`${WORK}/cells.json`, 'utf8'))
let seed = 7
const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a) }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))

const shots = {
  // 월요일: 뒤에서 날아온 공이 뚫고 나와, 블록이 폰 화면 밖으로 쏟아진다
  monday: () => ({
    frames: 120,
    size: 1,
    blocks: cells.tower.flatMap(({ x, y }) => [-1, 0, 1].map((d) => [x, d, y + 0.5])),
    gravity: -62,
    ball: { r: 4.4, density: 0.9, from: [2.2, 9.5, 27.5], v: [-9, -104, -8] },
    hit: 15, center: [0.5, 4.5, 25],
    push: (d) => 30 * Math.exp(-d / 17) + 5, toward: [0, -17, 3], shock: 190,
    wild: KO ? 2 : 7, low: KO ? 0 : 0.5, // 세로획이 긴 라틴 글자는 더 흩는다
    speed: (f) => f < 16 ? 1 : f < 19 ? 0.55 : f < 44 ? 0.15 : clamp(0.15 + (f - 44) / 17, 0, 1),
    statics: (add) => {
      add([0, 26, -2], [80, 35.2, 2])
      add([-33.86, -7.3, 30], [20, 1.7, 60]); add([33.86, -7.3, 30], [20, 1.7, 60])
      add([0, -7.3, -1.6], [80, 1.7, 1.6]); add([0, -7.3, 68], [80, 1.7, 8])
    },
  }),
  // 보는 숏폼: 왼쪽에서 날아온 공이 회색 글자를 통째로 쓸어 버린다
  shorts: () => ({
    frames: 90,
    size: KO ? 1 : 0.9,
    blocks: (KO
      ? [...word(cells.bricks[0]).map(([x, z]) => [x, z + 18.5]), ...word(cells.bricks[1])]
      : cells.bricks[0].map(({ x, y }) => [x * 0.9, (y + 0.5) * 0.9])).flatMap(([x, z]) => [-0.5, 0.5].map((d) => [x, d * (KO ? 1 : 0.9), z])),
    gravity: -70,
    ball: { r: 6.2, density: 2.2, from: [-24, -3, 21], v: [150, 6, -16] },
    hit: 30, center: [-26, -6, 14],
    push: (d) => 46 * Math.exp(-d / 34) + 16, toward: [66, -16, 16], shock: 420,
    speed: (f) => f < 32 ? 1 : f < 38 ? 0.3 : 1.05,
    statics: (add) => add([0, 0, -2], [400, 400, 2]),
  }),
  // 건너뛰기 단추: 공이 정면으로 뚫는다
  skip: () => {
    const W = 34, H = 11
    return {
      frames: 90,
      size: 1,
      blocks: Array.from({ length: W * H * 2 }, (_, i) => [(i % W) - (W - 1) / 2, (i >= W * H ? 1 : 0) - 0.5, Math.floor((i % (W * H)) / W) - (H - 1) / 2])
        .filter(([x, , z]) => (W / 2 - Math.abs(x)) + (H / 2 - Math.abs(z)) > 2.1), // 모서리는 둥글게
      gravity: -58,
      ball: { r: 4.2, density: 1, from: [3, 9, 1.2], v: [-6, -88, 1] },
      hit: 45, center: [1, 5, 0],
      push: (d) => 30 * Math.exp(-d / 12) + 7, toward: [0, -15, 3], shock: 220,
      speed: (f) => f < 49 ? 0.95 : f < 62 ? 0.26 : clamp(0.26 + (f - 62) / 10, 0, 1.15),
      statics: () => {},
    }
  },
}

/** 가로로 놓은 낱말의 칸 좌표 */
function word(list) {
  const out = []
  let x0 = 0
  for (const g of list) {
    const lo = Math.min(...g.map((c) => c.x)), hi = Math.max(...g.map((c) => c.x))
    for (const c of g) out.push([x0 + c.x - lo, c.y + 0.5])
    x0 += hi - lo + 2.5
  }
  const w = Math.max(...out.map((c) => c[0]))
  return out.map(([x, z]) => [x - w / 2, z])
}

const name = process.argv[2]
const s = shots[name]()
await RAPIER.init()
const world = new RAPIER.World({ x: 0, y: 0, z: s.gravity })
world.integrationParameters.numSolverIterations = 4
const half = 0.475 * s.size
const bodies = s.blocks.map(([x, y, z]) => {
  const b = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z).setLinearDamping(0.05).setAngularDamping(0.3))
  world.createCollider(RAPIER.ColliderDesc.cuboid(half, half, half).setRestitution(0.25).setFriction(0.6).setDensity(1), b)
  const d = Math.hypot(x - s.center[0], y - s.center[1], z - s.center[2])
  return { b, d, wake: d / s.shock, up: false, at: [x, y, z] }
})
s.statics(([x, y, z], [a, b, c]) => world.createCollider(RAPIER.ColliderDesc.cuboid(a, b, c).setRestitution(0.3).setFriction(0.5).setTranslation(x, y, z)))
const ball = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...s.ball.from).setCcdEnabled(true).setGravityScale(0.35))
world.createCollider(RAPIER.ColliderDesc.ball(s.ball.r).setDensity(s.ball.density).setRestitution(0.4), ball)
ball.setLinvel({ x: s.ball.v[0], y: s.ball.v[1], z: s.ball.v[2] }, true)

const n = bodies.length + 1
const out = new Float32Array(s.frames * n * 7)
let t = 0
const wake = () => {
  for (const o of bodies) {
    if (o.up || t < o.wake) continue
    o.up = true
    o.b.setBodyType(RAPIER.RigidBodyType.Dynamic, true)
    // 아래쪽 벽돌이 바닥으로 눌려 기둥째 서 있지 않게, 터지는 자리를 그 벽돌 높이보다 조금 아래로 내린다
    const from = s.low ? [s.center[0], s.center[1], Math.min(s.center[2], o.at[2] * s.low)] : s.center
    const away = Math.hypot(...o.at.map((v, i) => v - from[i])) || 1
    const dir = o.at.map((v, i) => (v - from[i]) / away)
    const p = s.push(o.d) * rnd(0.7, 1.3)
    const k = Math.exp(-o.d / 40) * rnd(0.6, 1.4)
    const w = s.wild ?? 2
    o.b.setLinvel({ x: dir[0] * p + s.toward[0] * k + rnd(-w, w), y: dir[1] * p + s.toward[1] * k + rnd(-w, w), z: dir[2] * p + s.toward[2] * k + rnd(-w, w) }, true)
    o.b.setAngvel({ x: rnd(-9, 9), y: rnd(-9, 9), z: rnd(-9, 9) }, true)
  }
}
for (let f = 0; f < s.frames; f++) {
  if (f > s.hit) {
    const dt = s.speed(f) / 30
    const sub = Math.max(1, Math.ceil(dt * 200))
    world.timestep = dt / sub
    for (let k = 0; k < sub; k++) { t += dt / sub; wake(); world.step() }
  }
  for (let i = 0; i < n; i++) {
    const b = i < n - 1 ? bodies[i].b : ball
    const p = b.translation(), q = b.rotation()
    // 맞기 전의 공은 같은 길을 거슬러 올라간 자리에 둔다
    const back = i === n - 1 && f < s.hit ? (f - s.hit) / 30 : 0
    out.set([p.x + s.ball.v[0] * back, p.y + s.ball.v[1] * back, p.z + s.ball.v[2] * back, q.w, q.x, q.y, q.z], (f * n + i) * 7)
  }
}
await mkdir(`${WORK}/sim`, { recursive: true })
await writeFile(`${WORK}/sim/${name}.f32`, Buffer.from(out.buffer))
await writeFile(`${WORK}/sim/${name}.json`, JSON.stringify({ frames: s.frames, n, size: s.size, ball: s.ball.r, home: s.blocks }))
console.log(name, n - 1, '블록', s.frames, '프레임')
