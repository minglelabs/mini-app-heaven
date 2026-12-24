import { THREE, makeStage, ease, clamp } from '../../sdk/stage3d.js'

const stage = makeStage({ fov: 26, light: [-7, 15, 12], area: 11, sun: 2.5, env: 0.85, shade: 0.2, shadeColor: 0x8a0c45, ground: false })
const { scene, camera } = stage
scene.environmentRotation.set(0.9, 2.1, 0) // 조명 반사가 얼굴 한가운데 앉지 않게 돌린다

// 아래 단은 낮은 소리, 위 단은 높은 소리. 무엇을 눌러도 어울리는 음만 넣었다.
const NOTES = [[130.8, 164.8, 196], [220, 261.6, 293.7], [329.6, 392, 440], [523.3, 587.3, 659.3]]
const COLORS = [['#7a3cff', '#ff2458', '#ff7a00'], ['#ffb300', '#35c93d', '#ff2a7f'], ['#12a8ff', '#ff5a1f', '#8a4dff'], ['#ff3d7f', '#ffc400', '#14c98f']]
const COLS = 3
const ROWS = 4
const GAP = 2.62
const RISE = 2.42
const DEEP = 1.7

// 계단
const stepMats = ['#ff9dbd', '#ffb0ca', '#ffc4d8', '#ffd8e6'].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.55, clearcoat: 0.25 }))
for (let r = 0; r < ROWS; r++) {
  const h = r * RISE + 9
  const m = new THREE.Mesh(new THREE.RoundedBoxGeometry(COLS * GAP + 0.7, h, DEEP + 0.02, 5, 0.26), stepMats[r])
  m.position.set(0, r * RISE - h / 2, -r * DEEP)
  m.castShadow = m.receiveShadow = true
  scene.add(m)
}

const profile = new THREE.CatmullRomCurve3([[0, 0], [0.8, 0], [0.97, 0.1], [1.01, 0.32], [0.97, 0.72], [0.86, 1.1], [0.66, 1.4], [0.38, 1.57], [0, 1.62]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', 0.45)
const domeGeo = new THREE.LatheGeometry(profile.getPoints(56).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 64)
const ball = new THREE.SphereGeometry(1, 32, 24)
const ink = new THREE.MeshPhysicalMaterial({ color: 0x2a0613, roughness: 0.12, clearcoat: 1 })
const shine = new THREE.MeshBasicMaterial({ color: 0xffffff })
const tongue = new THREE.MeshStandardMaterial({ color: 0xff6b81, roughness: 0.5 })
const gold = new THREE.MeshPhysicalMaterial({ color: 0xffc928, roughness: 0.2, metalness: 0.3, clearcoat: 1, emissive: 0xff9d00, emissiveIntensity: 0.55 })

const dot = (g, mat, x, y, z, sx, sy, sz) => {
  const m = new THREE.Mesh(ball, mat)
  m.position.set(x, y, z)
  m.scale.set(sx, sy, sz)
  g.add(m)
  return m
}

const jellies = []
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const g = new THREE.Group()
  g.position.set((c - 1) * GAP, r * RISE, -r * DEEP + 0.02)
  const col = new THREE.Color(COLORS[r][c])
  const body = new THREE.Mesh(domeGeo, new THREE.MeshPhysicalMaterial({
    color: col.clone().lerp(new THREE.Color('#fff'), 0.12), roughness: 0.1, transmission: 0.72, thickness: 1.7, ior: 1.32,
    attenuationColor: col, attenuationDistance: 1.15, clearcoat: 1, clearcoatRoughness: 0.06, specularIntensity: 1, envMapIntensity: 1.3,
    emissive: col, emissiveIntensity: 0.16,
  }))
  body.castShadow = true
  g.add(body)
  const face = new THREE.Group()
  g.add(face)
  const eyes = [-1, 1].map((s) => dot(face, ink, s * 0.33, 0.98, 0.83, 0.1, 0.135, 0.07))
  ;[-1, 1].forEach((s) => dot(face, shine, s * 0.33 + 0.03, 1.03, 0.895, 0.032, 0.032, 0.02))
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 12, 24, Math.PI), ink)
  smile.rotation.z = Math.PI
  smile.position.set(0, 0.79, 0.945)
  face.add(smile)
  const mouth = dot(face, ink, 0, 0.7, 0.93, 0.001, 0.001, 0.06)
  const lick = dot(face, tongue, 0, 0.6, 0.965, 0.001, 0.001, 0.04)
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.075, 16, 48), gold)
  halo.rotation.x = Math.PI / 2 - 0.25
  halo.position.y = 2.05
  halo.castShadow = true
  g.add(halo)
  scene.add(g)
  jellies.push({ g, face, eyes, smile, mouth, lick, halo, f: NOTES[r][c], a: 0, av: 0, tilt: 0, tv: 0, sing: 0, on: false, blink: Math.random() * 4, phase: Math.random() * 6 })
}

// 떠오르는 음표
const noteTex = (() => {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 })
  const g = c.getContext('2d')
  g.fillStyle = '#fff'
  g.beginPath(); g.ellipse(44, 94, 23, 17, -0.35, 0, 7); g.fill()
  g.fillRect(58, 22, 9, 74)
  g.beginPath(); g.moveTo(62, 18); g.quadraticCurveTo(100, 34, 94, 68); g.quadraticCurveTo(86, 46, 62, 46); g.fill()
  return new THREE.CanvasTexture(c)
})()
const notes = Array.from({ length: 26 }, () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTex, transparent: true, depthWrite: false }))
  s.visible = false
  scene.add(s)
  return { s, t: 9, v: new THREE.Vector3() }
})
let noteAt = 0

const voice = (f) => {
  const a = heaven.audio
  if (!a) return () => {}
  const { ctx, out, wet } = a
  const t = ctx.currentTime
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(0.5, t + 0.05)
  const src = ctx.createGain()
  src.gain.value = 0.3
  const lfo = ctx.createOscillator()
  const depth = ctx.createGain()
  lfo.frequency.value = 5.3
  depth.gain.setValueAtTime(0, t)
  depth.gain.linearRampToValueAtTime(f * 0.009, t + 0.5)
  lfo.connect(depth)
  lfo.start()
  const osc = [-8, 0, 7].map((d) => {
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(f * 0.94, t)
    o.frequency.exponentialRampToValueAtTime(f, t + 0.07)
    o.detune.value = d
    depth.connect(o.frequency)
    o.connect(src)
    o.start()
    return o
  })
  for (const [freq, q, k] of [[760, 7, 1], [1150, 9, 0.6], [2850, 11, 0.25], [380, 1.2, 0.5]]) {
    const b = ctx.createBiquadFilter()
    b.type = 'bandpass'
    b.frequency.value = freq
    b.Q.value = q
    const bg = ctx.createGain()
    bg.gain.value = k
    src.connect(b).connect(bg).connect(g)
  }
  g.connect(out)
  g.connect(wet)
  return () => {
    const e = ctx.currentTime
    g.gain.cancelScheduledValues(e)
    g.gain.setValueAtTime(g.gain.value, e)
    g.gain.exponentialRampToValueAtTime(0.0001, e + 0.5)
    for (const o of [...osc, lfo]) o.stop(e + 0.6)
  }
}

let sung = 0
const start = (j) => {
  j.av -= 7.5
  j.tv += (Math.random() - 0.5) * 5
  j.on = true
  j.stop = voice(j.f)
  j.held = 0
  heaven.buzz(6)
  for (let i = 0; i < 2; i++) {
    const n = notes[noteAt++ % notes.length]
    n.t = -i * 0.12
    n.s.position.copy(j.g.position).add(new THREE.Vector3((Math.random() - 0.5) * 0.9, 1.8, 0.9))
    n.v.set((Math.random() - 0.5) * 1.6, 2.4 + Math.random(), 0.5)
  }
  if (++sung === 24) heaven.end({ sung })
}
const stop = (j) => {
  j.on = false
  j.av += 3
  j.stop?.()
  j.stop = null
}

const ray = new THREE.Raycaster()
const hit = (x, y) => {
  ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
  let best = null
  for (const j of jellies) {
    const c = j.g.position.clone().add(new THREE.Vector3(0, 0.8, 0))
    const d = ray.ray.distanceToPoint(c)
    if (d < 1.2 && (!best || d < best.d)) best = { j, d }
  }
  return best?.j
}
const fingers = new Map()
const press = (id, j) => {
  const old = fingers.get(id)
  if (old === j) return
  if (old) setTimeout(() => stop(old), Math.max(0, 260 - old.held * 1000))
  j ? fingers.set(id, j) : fingers.delete(id)
  if (j && !j.on) start(j)
}
heaven.pointer({
  down: (x, y, id) => press(id, hit(x, y)),
  // 옆으로 쓸면 하프처럼 차례로 노래한다
  move: (x, y, id) => { const j = hit(x, y); if (j) press(id, j) },
  up: (x, y, id) => press(id, null),
})

stage.fit((w, h) => {
  const d = 32.5 / clamp((w / h) / 0.53, 0.6, 1.25)
  const mid = new THREE.Vector3(0, ((ROWS - 1) * RISE + 1.9) / 2 + 0.5, (-(ROWS - 1) * DEEP) / 2)
  camera.position.copy(mid).add(new THREE.Vector3(0, d * 0.235, d * 0.97))
  camera.lookAt(mid)
})

heaven.loop((dt, t) => {
  for (const j of jellies) {
    if (j.on) j.held += dt
    const goal = j.on ? 0.2 + Math.sin(t * 34) * 0.012 : Math.sin(t * 2.1 + j.phase) * 0.012
    for (let k = 0; k < 4; k++) {
      const h = dt / 4
      j.av += ((goal - j.a) * 260 - j.av * 7.5) * h
      j.a = clamp(j.a + j.av * h, -0.42, 0.5)
      j.tv += (-j.tilt * 210 - j.tv * 6) * h
      j.tilt += j.tv * h
    }
    const sy = 1 + j.a
    const sx = 1 / Math.sqrt(sy)
    j.g.scale.set(sx, sy, sx)
    j.g.rotation.z = j.tilt
    j.sing += ((j.on ? 1 : 0) - j.sing) * Math.min(1, dt * 22)
    const o = j.sing
    j.mouth.scale.set(0.001 + 0.17 * o, 0.001 + (0.23 + Math.sin(t * 34) * 0.012) * o, 0.06)
    j.lick.scale.set(0.001 + 0.1 * o, 0.001 + 0.075 * o, 0.04)
    j.smile.visible = o < 0.25
    j.blink -= dt
    if (j.blink < -0.12) j.blink = 1.5 + Math.random() * 4
    const lid = j.blink < 0 ? 0.12 : 1 - o * 0.72 // 노래할 땐 눈을 지그시
    j.eyes.forEach((e) => (e.scale.y = 0.135 * lid))
    const hk = ease.back(clamp(o))
    j.halo.scale.setScalar(Math.max(0.001, hk))
    j.halo.position.y = 1.75 + 0.42 * hk + Math.sin(t * 6 + j.phase) * 0.04
    j.halo.visible = o > 0.03
  }
  for (const n of notes) {
    n.t += dt
    n.s.visible = n.t > 0 && n.t < 1
    if (!n.s.visible) continue
    n.s.position.addScaledVector(n.v, dt)
    n.s.position.x += Math.sin(n.t * 9) * dt * 0.8
    n.s.material.opacity = 1 - n.t ** 3
    n.s.scale.setScalar(0.95 * ease.back(clamp(n.t * 5)))
  }
  stage.draw(dt)
})

/** 자동 연주용: 젤리의 화면 좌표 */
window.probe = () => jellies.map((j) => {
  const v = j.g.position.clone().add(new THREE.Vector3(0, 0.8, 0.8)).project(camera)
  return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight, on: j.on }
})
heaven.ready()
