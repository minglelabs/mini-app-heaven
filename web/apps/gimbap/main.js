import RAPIER from '../../vendor/rapier.js'
import { THREE, makeStage, ease, clamp } from '../../sdk/stage3d.js'
import { crossSection, seaweed, wood } from './art.js'
import { text } from './text.js'

await RAPIER.init()
const R = 1.75
const TARGET = 0.95 // 이 두께로 썰면 완벽
const COUNT = 10

const stage = makeStage({ fov: 34, light: [-8, 18, 9], area: 16, shade: 0.24, shadeColor: 0x8a5200, sun: 3, env: 0.5 })
const { scene, camera, renderer } = stage
const tex = (c, rx = 1, ry = 1) => {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = renderer.capabilities.getMaxAnisotropy()
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(rx, ry)
  return t
}

// 도마
const board = new THREE.Mesh(
  new THREE.RoundedBoxGeometry(8.2, 0.7, 30, 5, 0.3),
  new THREE.MeshStandardMaterial({ map: tex(wood(), 1, 1), roughness: 0.62 }),
)
board.position.set(0, -0.35, -5.2)
board.receiveShadow = board.castShadow = true
scene.add(board)

// 여기서 썰면 딱 좋다는 줄
const mark = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.03, 0.13), new THREE.MeshBasicMaterial({ color: 0xe5391b }))
mark.position.set(0, 0.015, TARGET)
scene.add(mark)

const faces = [1, 2, 3].map((s) => {
  const map = tex(crossSection(s))
  return new THREE.MeshPhysicalMaterial({ map, bumpMap: map, bumpScale: 2.2, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4 })
})
const skinTex = seaweed()
const skin = (len) => new THREE.MeshPhysicalMaterial({ map: tex(skinTex, 1.6, len / 7), roughness: 0.42, clearcoat: 0.75, clearcoatRoughness: 0.28 })

// 축이 z 인 원기둥. 앞뒤 뚜껑에 단면을 입힌다.
const tube = (len, face) => {
  const g = new THREE.CylinderGeometry(R, R, len, 72, 1)
  g.rotateX(Math.PI / 2)
  const m = new THREE.Mesh(g, [skin(len), face, face])
  m.castShadow = m.receiveShadow = true
  return m
}
const LONG = 22
const roll = tube(LONG, faces[0])
scene.add(roll)

// 칼
const knife = new THREE.Group()
{
  const s = new THREE.Shape()
  s.moveTo(-4.3, 1.1); s.quadraticCurveTo(-3.7, 0.12, -2.3, 0); s.lineTo(3.1, 0); s.lineTo(3.1, 2.1); s.lineTo(-3.2, 2.1); s.quadraticCurveTo(-4.1, 1.9, -4.3, 1.1)
  const blade = new THREE.Mesh(
    new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 20 }),
    new THREE.MeshStandardMaterial({ color: 0xf4f7fa, metalness: 0.55, roughness: 0.24, envMapIntensity: 2.6 }),
  )
  blade.position.z = -0.03
  const grip = new THREE.Mesh(new THREE.RoundedBoxGeometry(3.5, 0.95, 0.6, 5, 0.28), new THREE.MeshPhysicalMaterial({ color: 0xe5391b, roughness: 0.4, clearcoat: 0.8 }))
  grip.position.set(4.75, 1.55, 0)
  knife.add(blade, grip)
  for (const x of [3.9, 4.8, 5.7]) {
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.66, 20), blade.material)
    rivet.rotation.x = Math.PI / 2
    rivet.position.set(x, 1.55, 0)
    knife.add(rivet)
  }
  knife.traverse((o) => o.isMesh && (o.castShadow = true))
  scene.add(knife)
}

stage.fit((w, h) => {
  const wide = clamp((w / h) / 0.53, 0.72, 1.3)
  camera.position.set(6.2, 19.5, 21.5).multiplyScalar(1 / wide)
  camera.lookAt(0, 0.4, 1.5)
})

let world
let pusher
let slices = []
let out = 0.2
let speed = 1.9
let chop = 9
let state = 'cut' // cut → plate
let plateT = 0
let marks = []
let combo = 0
let idle = 0

const start = () => {
  world?.free()
  world = new RAPIER.World({ x: 0, y: -26, z: 0 })
  world.timestep = 1 / 120
  world.createCollider(RAPIER.ColliderDesc.cuboid(4.1, 0.35, 15).setTranslation(0, -0.35, -5.2).setFriction(0.55))
  world.createCollider(RAPIER.ColliderDesc.cuboid(40, 0.35, 40).setTranslation(0, -1.05, 0).setFriction(0.8))
  for (const x of [-4.4, 4.4]) world.createCollider(RAPIER.ColliderDesc.cuboid(0.3, 6, 16).setTranslation(x, 5.3, -4))
  world.createCollider(RAPIER.ColliderDesc.cuboid(6, 6, 0.3).setTranslation(0, 5.3, 9.9))
  // 김밥이 밀고 나오면서 앞의 조각들을 밀어낸다
  pusher = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, R, -LONG / 2))
  world.createCollider(RAPIER.ColliderDesc.cylinder(LONG / 2, R).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)).setFriction(0.2), pusher)
  slices.forEach((s) => scene.remove(s.mesh))
  slices = []
  marks = []
  combo = 0
  out = 0.2
  speed = 1.9
  state = 'cut'
  roll.visible = mark.visible = true
  drawDots()
}

const dots = document.getElementById('dots')
const drawDots = () => { dots.innerHTML = Array.from({ length: COUNT }, (_, i) => `<i class="${marks[i] ?? ''}"></i>`).join('') }

const sayEl = document.getElementById('say')
let sayT = 9
let sayHold = 0.55
const say = (line, small = '', hold = 0.55) => {
  sayEl.textContent = line
  if (small) sayEl.append(Object.assign(document.createElement('small'), { textContent: small }))
  sayT = 0
  sayHold = hold
}

const cut = () => {
  if (state !== 'cut' || chop < 0.12) return
  chop = 0
  idle = 0
  heaven.buzz(12)
  heaven.noise({ freq: 2600, q: 0.7, gain: 0.3, decay: 0.05 })
  heaven.tone(210, { to: 90, decay: 0.11, gain: 0.5, type: 'triangle' })
  if (out < 0.12) return
  const face = faces[slices.length % faces.length]
  const mesh = tube(out, face)
  mesh.position.set(0, R, out / 2)
  scene.add(mesh)
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, R + 0.02, out / 2 + 0.05)
    .setLinvel((Math.random() - 0.5) * 2.6, 1.5 + Math.random(), 4.4 + Math.random() * 2).setAngvel({ x: 2.6 + Math.random() * 1.6, y: (Math.random() - 0.5) * 1.6, z: (Math.random() - 0.5) * 2 }).setAngularDamping(0.7))
  world.createCollider(RAPIER.ColliderDesc.roundCylinder(Math.max(0.02, out / 2 - 0.05), R - 0.05, 0.05).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)).setFriction(0.5).setRestitution(0.12), body)
  slices.push({ mesh, body, thick: out })

  const off = Math.abs(out - TARGET) / TARGET
  const grade = off < 0.1 ? 'good' : off < 0.26 ? 'ok' : 'bad'
  marks.push(grade)
  combo = grade === 'good' ? combo + 1 : 0
  drawDots()
  if (grade === 'good') {
    say(combo > 1 ? text.combo(combo) : text.perfect)
    ;[0, 4, 7].forEach((n, i) => heaven.tone(523 * 2 ** ((n + Math.min(combo, 8)) / 12), { type: 'triangle', delay: i * 0.05, decay: 0.3, gain: 0.16, echo: 0.5 }))
  } else say(grade === 'ok' ? text.ok : out > TARGET ? text.thick : text.thin)
  out = 0
  speed = 1.9 + slices.length * 0.13
  roll.material[1] = roll.material[2] = faces[slices.length % faces.length]
  if (slices.length >= COUNT) finish()
}

const finish = () => {
  state = 'wait'
  setTimeout(() => {
    state = 'plate'
    plateT = 0
    // 접시에 담듯 줄 맞춰 쌓는다
    const rows = [4, 3, 2, 1]
    let i = 0
    rows.forEach((n, y) => { for (let k = 0; k < n; k++, i++) {
      const s = slices[i]
      s.from = s.mesh.position.clone()
      s.fromQ = s.mesh.quaternion.clone()
      s.to = new THREE.Vector3((k - (n - 1) / 2) * 2.1, 1.0 + y * 1.5, 6.9 - y * 1.75)
      s.toQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.62, 0.1, (Math.random() - 0.5) * 0.5))
      s.wait = i * 0.055
    } })
    const good = marks.filter((x) => x === 'good').length
    const err = slices.reduce((a, s) => a + Math.abs(s.thick - TARGET) / TARGET, 0) / slices.length
    setTimeout(() => {
      say(err < 0.08 ? text.master : err < 0.2 ? text.boss : err < 0.4 ? text.picnic : text.burst, text.score(good), 3.4)
      ;[523, 659, 784, 1047, 1319].forEach((f, k) => heaven.tone(f, { type: 'triangle', delay: k * 0.07, decay: 0.5, gain: 0.18, echo: 0.7 }))
      heaven.end({ good })
    }, 750)
  }, 700)
}

heaven.loop((dt) => {
  if (!world) return
  chop += dt
  idle += dt
  // 칼: 빠르게 내려와 잠깐 멈췄다 올라간다
  const rest = 4.3 + Math.sin(performance.now() / 420) * 0.1
  const y = chop < 0.05 ? rest * (1 - ease.in(chop / 0.05)) : chop < 0.1 ? 0 : rest * ease.out(clamp((chop - 0.1) / 0.24))
  knife.position.set(0, y + (state === 'plate' ? ease.in(clamp(plateT * 1.6)) * 12 : 0), -0.02)
  knife.rotation.z = (y / rest) * 0.2
  knife.rotation.x = (y / rest) * -0.12
  if (chop - dt < 0.05 && chop >= 0.05) stage.shake(0.42)

  if (state === 'cut' && chop > 0.12) {
    out += speed * dt
    if (out > TARGET * 2.6) cut()
  }
  roll.position.set(0, R, out - LONG / 2 - (state === 'plate' ? ease.in(clamp(plateT * 1.4)) * 14 : 0))
  mark.scale.x = 1 + 0.05 * Math.sin(performance.now() / 160)
  mark.visible = state === 'cut'

  if (state !== 'plate') {
    pusher.setNextKinematicTranslation({ x: 0, y: R, z: out - LONG / 2 - 0.02 })
    for (let k = 0; k < Math.max(1, Math.round(dt * 120)); k++) world.step()
    for (const s of slices) {
      s.mesh.position.copy(s.body.translation())
      s.mesh.quaternion.copy(s.body.rotation())
    }
  } else {
    plateT += dt
    for (const s of slices) {
      const k = clamp((plateT - s.wait) / 0.5)
      const e = ease.back(k)
      s.mesh.position.lerpVectors(s.from, s.to, e)
      s.mesh.position.y += Math.sin(Math.PI * k) * 2.2
      s.mesh.quaternion.slerpQuaternions(s.fromQ, s.toQ, ease.out(k))
    }
    if (plateT > 5.4) start()
  }

  sayT += dt
  const k = clamp(sayT / 0.18)
  sayEl.style.opacity = sayT < sayHold ? k : clamp(1 - (sayT - sayHold) * 5)
  sayEl.style.transform = `scale(${0.55 + 0.45 * ease.back(k)})`
  stage.draw(dt)
})
heaven.pointer({ down: cut })
start()
window.probe = () => ({ out, target: TARGET, state, n: slices.length, chop })
heaven.ready()
