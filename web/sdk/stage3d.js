// 3D 미니앱의 바탕. 배경은 투명해서 페이지 색이 그대로 비치고, 바닥에는 그림자만 앉는다.
import * as THREE from '../vendor/three.js'
export { THREE }

export const makeStage = ({ fov = 32, light = [6, 14, 9], area = 16, shade = 0.22, shadeColor = 0x2a0d00, env = 0.55, sun = 2.6, ground = true } = {}) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.VSMShadowMap
  document.body.append(renderer.domElement)

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = env

  const key = new THREE.DirectionalLight(0xfff4e2, sun)
  key.position.set(...light)
  key.castShadow = true
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.03
  // 그림자 계산이 보이는 바닥 안에서 끝나면 그림자가 직선으로 잘리고 그 자리에 실선이 남는다. 빛이 멀면 끝을 더 뒤로 민다
  const [x, y, z] = light
  const far = Math.max(70, Math.hypot(x, y, z) + (area * Math.hypot(x, z)) / y + 2)
  Object.assign(key.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: 0.5, far })
  scene.add(key, key.target)

  if (ground) {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ color: shadeColor, opacity: shade }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)
  }

  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 400)
  const fits = []
  let sharp = 3
  const resize = () => {
    const w = innerWidth
    const h = innerHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio, sharp))
    renderer.setSize(w, h)
    camera.aspect = w / h
    fits.forEach((f) => f(w, h))
    camera.updateProjectionMatrix()
  }
  addEventListener('resize', resize)
  heaven.onQuality((q) => {
    const [ratio, size, radius, samples] = [[3, 2048, 5, 14], [2, 1024, 2.5, 8], [1.5, 1024, 2.5, 8], [1.2, 512, 1.4, 6]][q]
    sharp = ratio
    renderer.transmissionResolutionScale = q ? 0.5 : 1 // 비치는 재질 뒤에 깔리는 그림
    if (key.shadow.mapSize.x !== size) {
      key.shadow.mapSize.set(size, size)
      key.shadow.map?.dispose()
      key.shadow.mapPass?.dispose()
      key.shadow.map = key.shadow.mapPass = null
    }
    key.shadow.radius = radius
    key.shadow.blurSamples = samples
    resize()
  })

  let shake = 0
  return {
    THREE, renderer, scene, camera, key,
    /** 화면 크기가 바뀔 때마다 부른다. 처음 한 번은 바로 부른다. */
    fit(f) { fits.push(f); resize() },
    shake: (k) => (shake = Math.max(shake, k)),
    draw(dt = 0) {
      shake *= Math.exp(-dt * 9)
      const k = shake
      const ox = (Math.random() - 0.5) * k
      const oy = (Math.random() - 0.5) * k
      camera.position.x += ox
      camera.position.y += oy
      renderer.render(scene, camera)
      camera.position.x -= ox
      camera.position.y -= oy
    },
  }
}

export const ease = {
  out: (k) => 1 - (1 - k) ** 3,
  in: (k) => k ** 3,
  back: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
  bounce: (k) => {
    const n = 7.5625
    const d = 2.75
    if (k < 1 / d) return n * k * k
    if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75
    if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375
    return n * (k -= 2.625 / d) * k + 0.984375
  },
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a, b, k) => a + (b - a) * k
