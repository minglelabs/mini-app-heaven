import * as THREE from '../../vendor/three.js'
import { text } from './text.js'

// 별 하나하나의 위치와 속도를 그림(텍스처)에 담아 GPU 로 움직인다.
const N = navigator.hardwareConcurrency > 6 ? 512 : 320
const TOUCH = 5

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
renderer.setClearColor(0x0a0a20, 1)
renderer.autoClear = false
document.body.prepend(renderer.domElement)
const hint = document.getElementById('hint')
hint.textContent = text.hint

const seedPos = new Float32Array(N * N * 4)
const seedHome = new Float32Array(N * N * 4)
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random())
for (let i = 0; i < N * N; i++) {
  // 나선팔 두 개와 가운데 덩어리
  const core = Math.random() < 0.24
  const r = core ? Math.abs(gauss()) * 0.17 : 0.16 + Math.random() ** 0.72 * 1.12
  const arm = (i % 2) * Math.PI
  const a = core ? Math.random() * 6.2832 : arm + r * 4.6 + gauss() * (0.2 + 0.14 / (r + 0.25))
  const y = gauss() * (core ? 0.07 : 0.022)
  seedHome.set([r, a, y, Math.random()], i * 4)
  seedPos.set([Math.cos(a) * r, y, Math.sin(a) * r, 1], i * 4)
}
const tex = (d) => {
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.FloatType)
  t.needsUpdate = true
  return t
}
const home = tex(seedHome)
const target = () => new THREE.WebGLRenderTarget(N, N, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false })
let pos = [target(), target()]
let vel = [target(), target()]

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
const flat = new THREE.Scene().add(quad)
const flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
const pass = (frag, uniforms) => new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, toneMapped: false, uniforms,
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `precision highp float; varying vec2 u; ${frag}`,
})
const run = (mat, out) => {
  quad.material = mat
  renderer.setRenderTarget(out)
  renderer.render(flat, flatCam)
}
const copy = pass('uniform sampler2D a; void main(){ gl_FragColor = texture2D(a, u); }', { a: { value: null } })

const touches = Array.from({ length: TOUCH }, () => ({ p: new THREE.Vector4(0, 0, 0, 0), v: new THREE.Vector3() }))
const bursts = [new THREE.Vector4(0, 0, 0, 9), new THREE.Vector4(0, 0, 0, 9), new THREE.Vector4(0, 0, 0, 9)]
const simVel = pass(`
  uniform sampler2D P, V, H; uniform float dt, t;
  uniform vec4 touch[${TOUCH}]; uniform vec3 drag[${TOUCH}]; uniform vec4 burst[3];
  vec3 curl(vec3 p){ return vec3(sin(p.y*7.+t)+cos(p.z*5.), .35*(sin(p.x*6.-t)+cos(p.z*6.)), sin(p.x*5.+t*.7)+cos(p.y*8.)); }
  void main(){
    vec3 p = texture2D(P, u).xyz; vec3 v = texture2D(V, u).xyz; vec4 h = texture2D(H, u);
    float a = h.y - t * .34 / (.34 + h.x);
    vec3 goal = vec3(cos(a) * h.x, h.z, sin(a) * h.x);
    float calm = 1.;
    vec3 f = vec3(0.);
    for (int i = 0; i < ${TOUCH}; i++) {
      if (touch[i].w < .5) continue;
      vec3 d = touch[i].xyz - p; float q = dot(d, d);
      float near = exp(-q * 5.5);
      calm = min(calm, 1. - .93 * near);
      vec3 spin = normalize(cross(d, vec3(0., 1., 0.)) + 1e-5);
      f += spin * near * 15. + d * near * 26. / (q * 6. + .16);
      f += drag[i] * exp(-q * 9.) * 11.;
      f.y += near * (h.w - .5) * 7.;
    }
    for (int i = 0; i < 3; i++) {
      float age = burst[i].w; if (age > 1.2) continue;
      vec3 d = p - burst[i].xyz; float l = length(d) + .02;
      float wave = exp(-pow((l - age * 1.5) * 5., 2.)) * exp(-age * 2.);
      f += normalize(d + vec3(0., (h.w - .5) * .3, 0.)) * wave * 62.;
      calm = min(calm, smoothstep(0., 1.2, age));
    }
    f += (goal - p) * 9.5 * calm + curl(p * 1.4) * .12;
    v += f * dt;
    v *= exp(-dt * mix(1.1, 3.6, calm));
    gl_FragColor = vec4(v, 1.);
  }`, {
  P: { value: null }, V: { value: null }, H: { value: home }, dt: { value: 0 }, t: { value: 0 },
  touch: { value: touches.map((x) => x.p) }, drag: { value: touches.map((x) => x.v) }, burst: { value: bursts },
})
const simPos = pass('uniform sampler2D P, V; uniform float dt; void main(){ vec4 p = texture2D(P, u); gl_FragColor = vec4(p.xyz + texture2D(V, u).xyz * dt, 1.); }', { P: { value: null }, V: { value: null }, dt: { value: 0 } })

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 50)
const uv = new Float32Array(N * N * 3)
for (let i = 0; i < N * N; i++) uv.set([((i % N) + 0.5) / N, (Math.floor(i / N) + 0.5) / N, 0], i * 3)
const starGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(uv, 3))
const starMat = new THREE.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  uniforms: { P: { value: null }, V: { value: null }, H: { value: home }, px: { value: 1 }, gain: { value: (512 / N) ** 2 } },
  vertexShader: `
    uniform sampler2D P, V, H; uniform float px, gain; varying vec3 c;
    void main(){
      vec4 h = texture2D(H, position.xy); vec3 p = texture2D(P, position.xy).xyz; float s = length(texture2D(V, position.xy).xyz);
      vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m;
      float big = step(.985, h.w);
      gl_PointSize = px * (1.5 + h.w * 1.5 + big * 4.5) * (2.6 / -m.z);
      vec3 inner = vec3(1., .74, .34), mid = vec3(1., .27, .24), outer = vec3(.1, .62, .86);
      vec3 base = mix(mix(inner, mid, smoothstep(.1, .52, h.x)), outer, smoothstep(.5, 1.05, h.x));
      float hot = smoothstep(.35, 2.6, s);
      c = mix(base, mix(vec3(1., .82, .4), vec3(1.), smoothstep(2., 5., s)), hot) * (.17 + .16 * hot + big * .5) * gain;
    }`,
  fragmentShader: `varying vec3 c; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = exp(-d * d * 3.2) - .04; if (a <= 0.) discard; gl_FragColor = vec4(c * a, 1.); }`,
})
const stars = new THREE.Points(starGeo, starMat)
stars.frustumCulled = false
scene.add(stars)

// 은은하게 번지는 빛
const glowMat = pass(`uniform sampler2D a; uniform vec2 d; void main(){ vec3 s = vec3(0.); float w = 0.;
  for (int i = -9; i <= 9; i++) { float k = exp(-float(i*i) / 28.); s += texture2D(a, u + d * float(i)).rgb * k; w += k; } gl_FragColor = vec4(s / w, 1.); }`, { a: { value: null }, d: { value: new THREE.Vector2() } })
const addMat = pass('uniform sampler2D a, b; void main(){ vec3 g = texture2D(b, u).rgb; vec3 c = vec3(.039, .039, .125) + texture2D(a, u).rgb + g * 1.05; c = c / (1. + max(max(c.r, c.g), c.b) * .16); gl_FragColor = vec4(c, 1.); }', { a: { value: null }, b: { value: null } })
let full, glow
let sharp = 3
const size = () => {
  const w = innerWidth
  const h = innerHeight
  const dpr = Math.min(devicePixelRatio, sharp)
  renderer.setPixelRatio(dpr)
  renderer.setSize(w, h)
  full?.dispose()
  glow?.forEach((g) => g.dispose())
  const opt = { type: THREE.HalfFloatType, depthBuffer: false }
  full = new THREE.WebGLRenderTarget(w * dpr, h * dpr, opt)
  glow = [0, 1].map(() => new THREE.WebGLRenderTarget(Math.round(w * 0.4), Math.round(h * 0.4), opt))
  starMat.uniforms.px.value = dpr
  camera.aspect = w / h
  const d = 4.5 / Math.min(1.25, Math.max(0.7, w / h / 0.53))
  camera.position.set(0, d * 0.74, d * 0.68)
  camera.lookAt(0, 0, 0.02)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
addEventListener('resize', size)
heaven.onQuality((q) => { sharp = [3, 2, 1.5, 1.2][q]; size() })

copy.uniforms.a.value = tex(seedPos)
run(copy, pos[0])
copy.uniforms.a.value = tex(new Float32Array(N * N * 4))
run(copy, vel[0])

const ray = new THREE.Raycaster()
const disc = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
const toDisc = (x, y) => {
  ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
  return ray.ray.intersectPlane(disc, new THREE.Vector3()) ?? new THREE.Vector3()
}
const fingers = new Map()
let burstAt = 0
let played = 0
heaven.pointer({
  down(x, y, id) {
    const slot = touches.findIndex((q) => q.p.w < 0.5)
    if (slot < 0) return
    fingers.set(id, { slot, at: toDisc(x, y) })
    touches[slot].p.set(...toDisc(x, y), 1)
    touches[slot].v.set(0, 0, 0)
    hint.style.opacity = 0
    heaven.tone(110, { to: 165, glide: 0.6, decay: 1.4, attack: 0.2, gain: 0.22, echo: 1 })
  },
  move(x, y, id) {
    const f = fingers.get(id)
    if (f) f.to = toDisc(x, y)
  },
  up(x, y, id) {
    const f = fingers.get(id)
    if (!f) return
    fingers.delete(id)
    const q = touches[f.slot]
    bursts[burstAt++ % 3].set(q.p.x, q.p.y, q.p.z, 0)
    q.p.w = 0
    heaven.buzz(15)
    heaven.tone(90, { to: 30, decay: 0.9, gain: 0.5 })
    ;[523, 659, 784, 988, 1319].forEach((n, i) => heaven.tone(n, { delay: i * 0.05, decay: 1.2, gain: 0.07, echo: 1 }))
    if (++played === 3) heaven.end()
  },
})

let clock = 0
heaven.loop((dt) => {
  clock += dt
  for (const b of bursts) b.w += dt
  for (const f of fingers.values()) {
    const q = touches[f.slot]
    if (!f.to || !dt) continue
    const next = new THREE.Vector3(q.p.x, q.p.y, q.p.z).lerp(f.to, 1 - Math.exp(-dt * 26))
    q.v.set(next.x - q.p.x, 0, next.z - q.p.z).divideScalar(dt).clampLength(0, 5)
    q.p.set(next.x, next.y, next.z, 1)
  }
  const sub = 2
  for (let k = 0; k < sub && dt; k++) {
    simVel.uniforms.P.value = pos[0].texture
    simVel.uniforms.V.value = vel[0].texture
    simVel.uniforms.dt.value = dt / sub
    simVel.uniforms.t.value = clock
    run(simVel, vel[1])
    vel.reverse()
    simPos.uniforms.P.value = pos[0].texture
    simPos.uniforms.V.value = vel[0].texture
    simPos.uniforms.dt.value = dt / sub
    run(simPos, pos[1])
    pos.reverse()
  }
  starMat.uniforms.P.value = pos[0].texture
  starMat.uniforms.V.value = vel[0].texture
  renderer.setRenderTarget(full)
  renderer.setClearColor(0x000000, 1)
  renderer.clear()
  renderer.render(scene, camera)
  glowMat.uniforms.a.value = full.texture
  glowMat.uniforms.d.value.set(1.6 / glow[0].width, 0)
  run(glowMat, glow[0])
  glowMat.uniforms.a.value = glow[0].texture
  glowMat.uniforms.d.value.set(0, 1.6 / glow[0].height)
  run(glowMat, glow[1])
  addMat.uniforms.a.value = full.texture
  addMat.uniforms.b.value = glow[1].texture
  run(addMat, null)
})
heaven.ready()
