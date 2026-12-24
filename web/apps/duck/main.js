import { THREE, makeStage, ease, clamp, mix } from '../../sdk/stage3d.js'
import { text } from './text.js'

const R = 3.5 // 미끄럼틀 반지름
const LIP = 1.95 // 바닥에서 가장자리까지의 각도
const STEP = 1.4 // 경로를 나누는 간격
const CHUNK = 40 // 한 덩어리에 들어가는 마디 수
const END = 900 // 결승선까지의 거리

const stage = makeStage({ fov: 66, light: [-10, 24, 6], area: 22, sun: 2.6, env: 0.75, ground: false })
const { scene, camera, key } = stage
scene.fog = new THREE.Fog(0x8fe8ea, 60, 150)

// ── 길: 앞으로 가면서 계속 이어 붙인다 ─────────────────────────
let path = []
let heading = 0
let bend = 0
let bendTo = 0
let bendFor = 0
const addPoint = () => {
  const last = path.at(-1) ?? { p: new THREE.Vector3(0, 0, 0), i: -1 }
  const i = last.i + 1
  if (--bendFor < 0) {
    bendFor = 12 + Math.random() * 16
    bendTo = i < 14 ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.02 + Math.random() * 0.034)
  }
  bend += (bendTo - bend) * 0.12
  heading += bend
  const dir = new THREE.Vector3(Math.sin(heading), -0.27 - 0.12 * Math.sin(i * 0.09), -Math.cos(heading)).normalize()
  const p = i ? last.p.clone().addScaledVector(dir, STEP) : last.p.clone()
  const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize()
  path.push({ i, p, dir, side, up: new THREE.Vector3().crossVectors(side, dir), bend })
}
const at = (s) => {
  const k = clamp(s / STEP - path[0].i, 0, path.length - 1.001)
  const a = path[Math.floor(k)]
  const b = path[Math.floor(k) + 1]
  const f = k % 1
  return { p: a.p.clone().lerp(b.p, f), dir: a.dir.clone().lerp(b.dir, f).normalize(), side: a.side.clone().lerp(b.side, f).normalize(), up: a.up.clone().lerp(b.up, f).normalize(), bend: mix(a.bend, b.bend, f) }
}
// 미끄럼틀 안쪽 면 위의 한 점. phi 0 은 바닥, 양수는 오른쪽 벽.
const onSlide = (s, phi, h = 0) => {
  const f = at(s)
  const q = R - h
  return { ...f, pos: f.p.clone().addScaledVector(f.side, Math.sin(phi) * q).addScaledVector(f.up, R - Math.cos(phi) * q), n: f.side.clone().multiplyScalar(-Math.sin(phi)).addScaledVector(f.up, Math.cos(phi)) }
}

// ── 미끄럼틀 모양 ──────────────────────────────────────────────
const pinkA = new THREE.Color('#ff4f6d')
const pinkB = new THREE.Color('#ff7d92')
const slideMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.15, side: THREE.DoubleSide })
const rimMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 0.8 })
const waterTex = (() => {
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 512 })
  const g = c.getContext('2d')
  g.fillStyle = 'rgba(48,205,245,.93)'
  g.fillRect(0, 0, 256, 512)
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 256
    const y = Math.random() * 512
    const l = 40 + Math.random() * 130
    g.strokeStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.6})`
    g.lineWidth = 2 + Math.random() * 6
    g.lineCap = 'round'
    for (const o of [0, -512, 512]) { g.beginPath(); g.moveTo(x, y + o); g.quadraticCurveTo(x + (Math.random() - 0.5) * 16, y + o + l / 2, x, y + o + l); g.stroke() }
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
})()
const waterMat = new THREE.MeshPhysicalMaterial({ map: waterTex, transparent: true, roughness: 0.2, clearcoat: 0.6, emissive: 0x0fb4e6, emissiveIntensity: 0.28, envMapIntensity: 0.55, side: THREE.DoubleSide, depthWrite: false })

const strip = (from, n, angles, radius, color) => {
  const pos = []
  const nor = []
  const uv = []
  const col = []
  const idx = []
  const m = angles.length
  for (let i = 0; i <= n; i++) {
    const f = path[from + i - path[0].i]
    angles.forEach((a, k) => {
      const p = f.p.clone().addScaledVector(f.side, Math.sin(a) * radius).addScaledVector(f.up, R - Math.cos(a) * radius)
      const no = f.side.clone().multiplyScalar(-Math.sin(a)).addScaledVector(f.up, Math.cos(a))
      pos.push(p.x, p.y, p.z)
      nor.push(no.x, no.y, no.z)
      uv.push(k / (m - 1), (from + i) / 9)
      if (color) { const c = color(from + i); col.push(c.r, c.g, c.b) }
      if (i < n && k < m - 1) {
        const q = i * m + k
        idx.push(q, q + 1, q + m, q + 1, q + m + 1, q + m)
      }
    })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  return g
}
const span = (a, n) => Array.from({ length: n }, (_, k) => -a + (2 * a * k) / (n - 1))

// ── 오리 ───────────────────────────────────────────────────────
const yellow = new THREE.MeshPhysicalMaterial({ color: 0xffd010, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.12 })
const beak = new THREE.MeshPhysicalMaterial({ color: 0xff6a13, roughness: 0.35, clearcoat: 0.6 })
const black = new THREE.MeshPhysicalMaterial({ color: 0x101418, roughness: 0.1, clearcoat: 1 })
const white = new THREE.MeshBasicMaterial({ color: 0xffffff })
const ball = new THREE.SphereGeometry(1, 36, 26)
const part = (g, mat, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Mesh(ball, mat)
  m.position.set(x, y, z)
  m.scale.set(sx, sy, sz)
  m.rotation.set(rx, ry, rz)
  m.castShadow = true
  g.add(m)
  return m
}
const makeDuck = (hat) => { // -z 를 본다
  const g = new THREE.Group()
  const body = new THREE.Group()
  g.add(body)
  part(body, yellow, 0, 0.62, 0.1, 0.92, 0.72, 1.12)
  part(body, yellow, 0, 0.95, 1.02, 0.42, 0.36, 0.5, 0.7)
  part(body, yellow, 0.78, 0.76, 0.2, 0.24, 0.42, 0.66, 0.15, 0, -0.35)
  part(body, yellow, -0.78, 0.76, 0.2, 0.24, 0.42, 0.66, 0.15, 0, 0.35)
  const head = new THREE.Group()
  head.position.set(0, 1.62, -0.55)
  body.add(head)
  part(head, yellow, 0, 0, 0, 0.68)
  part(head, beak, 0, -0.1, -0.68, 0.34, 0.12, 0.34)
  part(head, beak, 0, -0.2, -0.62, 0.26, 0.08, 0.26)
  for (const s of [-1, 1]) {
    part(head, black, s * 0.36, 0.16, -0.52, 0.12, 0.155, 0.08)
    part(head, white, s * 0.33, 0.22, -0.6, 0.04)
  }
  if (hat) { // 물안경
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.055, 12, 48), new THREE.MeshStandardMaterial({ color: 0xff4f6d, roughness: 0.4 }))
    strap.rotation.x = Math.PI / 2 - 0.35
    strap.position.y = 0.26
    head.add(strap)
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.06, 12, 30), strap.material)
      lens.position.set(s * 0.25, 0.47, -0.46)
      lens.rotation.x = 0.75
      head.add(lens)
      const glass = part(head, new THREE.MeshPhysicalMaterial({ color: 0x35d6ff, roughness: 0.05, clearcoat: 1 }), s * 0.25, 0.47, -0.46, 0.17, 0.17, 0.05, 0.75)
      glass.castShadow = false
    }
  }
  g.userData = { body, head }
  return g
}
const hero = makeDuck(true)
scene.add(hero)

// ── 길 위의 것들 ───────────────────────────────────────────────
const beachBall = (() => {
  const c = Object.assign(document.createElement('canvas'), { width: 600, height: 100 })
  const g = c.getContext('2d')
  ;['#ff3d3d', '#fff', '#2f7bff', '#fff', '#ffcf1a', '#fff'].forEach((f, i) => { g.fillStyle = f; g.fillRect(i * 100, 0, 100, 100) })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.3, clearcoat: 0.8 })
})()
const boostMat = new THREE.MeshBasicMaterial({ color: 0xffee3b, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })
const tubeMat = [0xffffff, 0xffcf1a, 0x2f7bff].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 0.8 }))

let chunks = []
let things = []
let built = 0
const build = () => {
  const from = built * CHUNK
  while (path.at(-1).i < from + CHUNK + 60) addPoint()
  const g = new THREE.Group()
  const stripes = (i) => (Math.floor(i / 5) % 2 ? pinkA : pinkB)
  const slide = new THREE.Mesh(strip(from, CHUNK, span(LIP, 30), R, stripes), slideMat)
  slide.receiveShadow = true
  const water = new THREE.Mesh(strip(from, CHUNK, span(0.95, 16), R - 0.07), waterMat)
  water.receiveShadow = true
  g.add(slide, water)
  for (const s of [-1, 1]) {
    const pts = Array.from({ length: CHUNK + 1 }, (_, i) => {
      const f = path[from + i - path[0].i]
      return f.p.clone().addScaledVector(f.side, Math.sin(s * LIP) * R).addScaledVector(f.up, R - Math.cos(LIP) * R)
    })
    const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), CHUNK, 0.24, 10), rimMat)
    rim.castShadow = true
    g.add(rim)
  }
  if (built % 2 === 1) { // 튜브 터널
    const f = at((from + 20) * STEP)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 1.5, 0.62, 20, 60), tubeMat[built % 3])
    ring.position.copy(f.p).addScaledVector(f.up, R * 0.72)
    ring.lookAt(ring.position.clone().add(f.dir))
    ring.castShadow = true
    g.add(ring)
  }
  scene.add(g)
  chunks.push({ g, from })
  if (built > 0) {
    for (let k = 0; k < 4; k++) {
      const s = (from + 4 + k * 10 + Math.random() * 3) * STEP
      if (s > END - 20) break
      const phi = (Math.random() - 0.5) * 1.9
      if (k % 2 === 0) { // 아기 오리 셋
        for (let j = 0; j < 3; j++) {
          const mesh = makeDuck(false)
          mesh.scale.setScalar(0.5)
          things.push({ kind: 'baby', s: s + j * 2.6, phi: phi + j * 0.1, mesh })
          scene.add(mesh)
        }
      } else if (Math.random() < 0.55) {
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.15, 36, 24), beachBall)
        mesh.castShadow = true
        things.push({ kind: 'ball', s, phi, mesh })
        scene.add(mesh)
      } else {
        const mesh = new THREE.Group()
        for (let j = 0; j < 3; j++) {
          const sh = new THREE.Shape([[-0.95, 0], [0, 0.85], [0.95, 0], [0.95, 0.5], [0, 1.35], [-0.95, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)))
          const a = new THREE.Mesh(new THREE.ShapeGeometry(sh), boostMat)
          a.rotation.x = -Math.PI / 2
          a.position.set(0, 0.14, -j * 1.15)
          mesh.add(a)
        }
        things.push({ kind: 'boost', s, phi, mesh })
        scene.add(mesh)
      }
    }
  }
  built++
}

// ── 물보라 ─────────────────────────────────────────────────────
const DROPS = 260
const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshPhysicalMaterial({ color: 0xeafdff, roughness: 0.1, clearcoat: 1 }), DROPS)
drops.frustumCulled = false
scene.add(drops)
const spray = Array.from({ length: DROPS }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0.1 }))
let sprayAt = 0
const splash = (pos, vel, r) => {
  const d = spray[sprayAt++ % DROPS]
  d.life = 1
  d.p.copy(pos)
  d.v.copy(vel)
  d.r = r
}

// ── 진행 ───────────────────────────────────────────────────────
let s = 0
let speed = 24
let phi = 0
let phiV = 0
let want = 0
let boost = 0
let stun = 0
let family = []
let trail = []
let done = false
let doneT = 0
const camP = new THREE.Vector3()
const camL = new THREE.Vector3()

const nEl = document.querySelector('#n b')
const unitEl = document.querySelector('#n small')
const count = (n) => { nEl.textContent = n; unitEl.textContent = text.ducks(n) }
count(0)
const sayEl = document.getElementById('say')
let sayT = 9
let sayFor = 0.7
let pop = 0
const say = (line, hold = 0.7) => { sayEl.textContent = line; sayT = 0; sayFor = hold }

const reset = () => {
  chunks.forEach((c) => scene.remove(c.g))
  things.forEach((t) => scene.remove(t.mesh))
  family.forEach((f) => scene.remove(f))
  chunks = []
  things = []
  family = []
  trail = []
  path = []
  heading = bend = bendTo = bendFor = built = 0
  s = 6
  speed = 24
  phi = phiV = want = boost = stun = doneT = 0
  done = false
  addPoint()
  for (let i = 0; i < 4; i++) build()
  camP.set(0, 0, 0)
}

const place = (mesh, s, phi, h, lean = 0) => {
  const f = onSlide(s, phi, h)
  mesh.position.copy(f.pos)
  const z = f.dir.clone().negate()
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(f.n, z), f.n, z))
  if (lean) mesh.rotateY(lean)
  return f
}

heaven.loop((dt, t) => {
  if (!path.length) return
  const cruise = 25 + Math.min(s / 60, 9)
  boost = Math.max(0, boost - dt)
  stun = Math.max(0, stun - dt)
  speed += ((stun ? 13 : cruise + (boost ? 17 : 0)) - speed) * Math.min(1, dt * 3)
  if (!done) s += speed * dt
  else { doneT += dt; s += speed * dt * Math.max(0.12, 1 - doneT) }

  // 굽은 길에서는 바깥으로 밀리고, 손가락이 그걸 이긴다
  const f0 = at(s)
  const force = -Math.sin(phi) * 9 - f0.bend * speed * speed * 0.5 + (want - phi) * 34 - phiV * 7.5
  phiV += force * dt
  phi = clamp(phi + phiV * dt, -1.6, 1.6)
  want *= Math.exp(-dt * 0.35)

  trail.unshift({ s, phi })
  if (trail.length > 900) trail.pop()

  const f = place(hero, s, phi, 0.12, -phiV * 0.16)
  hero.userData.body.rotation.z = clamp(phiV * 0.14, -0.4, 0.4) + (stun ? Math.sin(t * 40) * 0.25 : 0)
  hero.userData.body.rotation.y = stun ? stun * 9 : 0
  hero.userData.body.position.y = Math.abs(Math.sin(t * 13)) * 0.06
  hero.userData.head.rotation.x = -0.06 + Math.sin(t * 13) * 0.05

  let behind = 0
  family.forEach((d, i) => {
    const target = s - 1.7 - i * 1.18
    while (behind < trail.length - 1 && trail[behind].s > target) behind++
    const q = trail[behind]
    place(d, Math.max(target, path[0].i * STEP + 1), (q?.phi ?? 0) + Math.sin(t * 9 + i) * 0.03, 0.12)
    d.userData.body.position.y = Math.abs(Math.sin(t * 14 + i * 1.1)) * 0.34
    d.scale.setScalar(0.5 * ease.back(clamp(d.userData.born += dt * 4)))
  })

  for (const o of things) {
    if (o.gone) continue
    if (o.kind === 'ball') {
      place(o.mesh, o.s, o.phi, 1.15)
      o.mesh.rotateX(t * 2)
    } else if (o.kind === 'baby') {
      place(o.mesh, o.s, o.phi, 0.1)
      o.mesh.rotateY(Math.PI + Math.sin(t * 5 + o.s) * 0.4)
      o.mesh.userData.body.position.y = Math.abs(Math.sin(t * 6 + o.s)) * 0.5
    } else place(o.mesh, o.s, o.phi, 0)
    const near = Math.abs(o.s - s)
    if (near > 1.7 || Math.abs(o.phi - phi) * R > (o.kind === 'baby' ? 1.75 : 1.7) || done) continue
    o.gone = true
    if (o.kind === 'baby') {
      o.mesh.userData.born = 0.3
      family.push(o.mesh)
      o.mesh.userData.body.position.y = 0
      pop = 1
      heaven.buzz(8)
      const k = family.length
      heaven.tone(620 * 2 ** (((k * 2) % 12) / 12), { to: 940 * 2 ** (((k * 2) % 12) / 12), glide: 0.07, type: 'square', decay: 0.1, gain: 0.09 })
      for (let i = 0; i < 8; i++) splash(f.pos, f.n.clone().multiplyScalar(5 + Math.random() * 4).addScaledVector(f.side, (Math.random() - 0.5) * 9).addScaledVector(f.dir, speed * 0.8), 0.12 + Math.random() * 0.1)
    } else if (o.kind === 'boost') {
      boost = 1.25
      say(text.boost)
      stage.shake(0.3)
      heaven.noise({ freq: 900, q: 0.5, gain: 0.35, decay: 0.7, attack: 0.05 })
      heaven.tone(200, { to: 900, glide: 0.4, decay: 0.5, type: 'sawtooth', gain: 0.1 })
      o.gone = false
      o.kind = 'used'
    } else {
      stun = 0.7
      stage.shake(0.9)
      say(text.hit)
      scene.remove(o.mesh)
      heaven.tone(170, { to: 60, decay: 0.3, gain: 0.5 })
      heaven.buzz(30)
      for (const lost of family.splice(-3)) scene.remove(lost)
      for (let i = 0; i < 40; i++) splash(f.pos, f.n.clone().multiplyScalar(4 + Math.random() * 9).addScaledVector(f.side, (Math.random() - 0.5) * 16).addScaledVector(f.dir, speed * 0.6), 0.12 + Math.random() * 0.2)
    }
    count(family.length)
  }

  // 물보라
  if (!done || doneT < 0.7) for (let i = 0; i < (boost ? 5 : 3); i++) {
    const side = i % 2 ? 1 : -1
    splash(onSlide(s - 0.8, phi + side * 0.24, 0.15).pos, f.n.clone().multiplyScalar(2.5 + Math.random() * 4).addScaledVector(f.side, side * (2 + Math.random() * 4)).addScaledVector(f.dir, speed * 0.55), 0.06 + Math.random() * 0.13)
  }
  const m = new THREE.Matrix4()
  spray.forEach((d, i) => {
    if (d.life > 0) {
      d.life -= dt * 1.7
      d.v.y -= 20 * dt
      d.p.addScaledVector(d.v, dt)
    }
    m.makeScale(...Array(3).fill(d.r * Math.max(0, Math.min(1, d.life * 2.5))))
    m.setPosition(d.p)
    drops.setMatrixAt(i, m)
  })
  drops.instanceMatrix.needsUpdate = true

  // 길을 앞에 잇고 뒤는 지운다
  while (built * CHUNK * STEP < s + 190) build()
  while (chunks[0] && (chunks[0].from + CHUNK) * STEP < s - 24) {
    const c = chunks.shift()
    scene.remove(c.g)
    c.g.traverse((o) => o.isMesh && o.geometry !== ball && o.geometry.dispose())
  }
  while (path[0].i * STEP < s - 60) path.shift()
  things = things.filter((o) => o.s > s - 12 || o.gone || (scene.remove(o.mesh), false))
  waterTex.offset.y = -t * 1.5

  // 카메라는 오리 뒤 위에서 따라간다
  const back = at(s - 9.5)
  const front = at(s + 9)
  const aimP = back.p.clone().addScaledVector(back.up, 6.1).addScaledVector(back.side, Math.sin(phi) * 1.7)
  const aimL = front.p.clone().addScaledVector(front.up, 0.9).addScaledVector(front.side, Math.sin(phi) * 1.1)
  if (camP.lengthSq() === 0) { camP.copy(aimP); camL.copy(aimL) }
  camP.lerp(aimP, 1 - Math.exp(-dt * 11))
  camL.lerp(aimL, 1 - Math.exp(-dt * 9))
  camera.position.copy(camP)
  camera.up.copy(back.up).lerp(new THREE.Vector3(0, 1, 0), 0.4).normalize()
  camera.lookAt(camL)
  const fov = 62 + (speed - 24) * 0.9
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix() }
  key.position.copy(f.pos).add(new THREE.Vector3(-10, 24, 6))
  key.target.position.copy(f.pos)

  if (!done && s > END) {
    done = true
    say(text.family(family.length + 1), 3)
    ;[523, 659, 784, 1047].forEach((h, i) => heaven.tone(h, { type: 'square', delay: i * 0.09, decay: 0.3, gain: 0.1, echo: 0.6 }))
    heaven.end({ family: family.length })
  }
  if (done && doneT > 3.4) { reset(); count(0) }

  pop = Math.max(0, pop - dt * 5)
  nEl.style.transform = `scale(${1 + 0.35 * Math.sin(pop * Math.PI)})`
  sayT += dt
  const k = clamp(sayT / 0.16)
  sayEl.style.opacity = sayT < sayFor ? k : clamp(1 - (sayT - sayFor) * 5)
  sayEl.style.transform = `scale(${0.55 + 0.45 * ease.back(k)})`
  stage.draw(dt)
})

heaven.pointer({ move: (x, y, id, dx) => { want = clamp(want + dx * 0.0125, -1.45, 1.45) } })
stage.fit(() => {})
reset()
window.probe = () => ({
  s, phi, want, family: family.length, done, stun, boost,
  next: things.filter((o) => !o.gone && o.kind !== 'used' && o.s > s + 1 && o.s < s + 26).map((o) => ({ kind: o.kind, ds: o.s - s, phi: o.phi })),
})
heaven.ready()
