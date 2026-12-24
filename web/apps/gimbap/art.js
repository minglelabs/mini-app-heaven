// 김밥의 단면과 겉면을 그린다. 그림 파일 없이 캔버스로 만든다.
export const seeded = (s) => () => {
  s = (s + 0x6d2b79f5) | 0
  let t = Math.imul(s ^ (s >>> 15), 1 | s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pad = (w, h) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
  return [c, c.getContext('2d')]
}
const pick = (r, a) => a[(r() * a.length) | 0]

export const crossSection = (seed = 1, S = 1024) => {
  const r = seeded(seed)
  const [c, g] = pad(S, S)
  g.translate(S / 2, S / 2)
  g.scale(S / 2, S / 2)

  // 김
  g.fillStyle = '#0f1d15'
  g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill()
  // 밥
  g.fillStyle = '#e4d6b8'
  g.beginPath()
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * Math.PI * 2
    const q = 0.935 + Math.sin(a * 9 + seed) * 0.008 + (r() - 0.5) * 0.014
    g.lineTo(Math.cos(a) * q, Math.sin(a) * q)
  }
  g.fill()
  const grain = (x, y, k) => {
    g.save()
    g.translate(x, y)
    g.rotate(r() * 6.3)
    g.fillStyle = 'rgba(150,120,70,.4)'
    g.beginPath(); g.ellipse(0.006, 0.01, 0.049 * k, 0.026 * k, 0, 0, 7); g.fill()
    g.fillStyle = pick(r, ['#fffdf7', '#fbf5e8', '#fff', '#f6eedd'])
    g.beginPath(); g.ellipse(0, 0, 0.047 * k, 0.023 * k, 0, 0, 7); g.fill()
    g.fillStyle = 'rgba(255,255,255,.9)'
    g.beginPath(); g.ellipse(-0.008, -0.006, 0.02 * k, 0.006 * k, 0, 0, 7); g.fill()
    g.restore()
  }
  for (let i = 0; i < 1500; i++) {
    const a = r() * 6.3
    const q = 0.4 + Math.sqrt(r()) * 0.5
    if (q < 0.905) grain(Math.cos(a) * q, Math.sin(a) * q, 0.85 + r() * 0.4)
  }

  // 속재료
  const block = (x, y, w, h, rot, fill, edge, inner) => {
    g.save()
    g.translate(x, y)
    g.rotate(rot)
    g.fillStyle = 'rgba(60,35,10,.35)'
    g.beginPath(); g.roundRect(-w / 2 + 0.012, -h / 2 + 0.016, w, h, 0.035); g.fill()
    g.fillStyle = edge
    g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 0.035); g.fill()
    g.fillStyle = fill
    g.beginPath(); g.roundRect(-w / 2 + 0.014, -h / 2 + 0.014, w - 0.028, h - 0.028, 0.026); g.fill()
    inner?.(w, h)
    g.restore()
  }
  g.fillStyle = 'rgba(120,85,40,.32)'
  g.beginPath(); g.arc(0, 0.01, 0.5, 0, 7); g.fill()
  // 시금치
  for (let i = 0; i < 90; i++) {
    const a = r() * 6.3
    const q = Math.sqrt(r()) * 0.2
    g.save()
    g.translate(-0.27 + Math.cos(a) * q * 0.95, 0.17 + Math.sin(a) * q)
    g.rotate(r() * 6.3)
    g.fillStyle = pick(r, ['#1f7a2e', '#2f9a3c', '#176226', '#48b04a', '#0f4f1d'])
    g.beginPath(); g.ellipse(0, 0, 0.07, 0.024, 0, 0, 7); g.fill()
    g.restore()
  }
  // 당근
  for (let i = 0; i < 15; i++) block(0.29 + (r() - 0.5) * 0.25, 0.2 + (r() - 0.5) * 0.24, 0.085, 0.085, r() * 1.5, pick(r, ['#ff7a10', '#ff8a24', '#ff6a00']), '#d95200')
  // 우엉
  for (let i = 0; i < 6; i++) block(0.03 + (r() - 0.5) * 0.2, 0.36 + (r() - 0.5) * 0.1, 0.09, 0.055, r() * 3, pick(r, ['#8d4a1e', '#a65b28']), '#5d2c0e')
  // 달걀
  block(-0.17, -0.25, 0.42, 0.25, -0.16, '#ffc928', '#e8a200', (w, h) => {
    g.strokeStyle = '#fff0a6'
    g.lineWidth = 0.012
    for (const k of [-0.22, 0.02, 0.24]) { g.beginPath(); g.moveTo(-w / 2 + 0.03, h * k); g.quadraticCurveTo(0, h * (k + 0.1), w / 2 - 0.03, h * k); g.stroke() }
  })
  // 햄
  block(0.25, -0.18, 0.27, 0.26, 0.14, '#ff8d84', '#e85f59', (w, h) => {
    g.fillStyle = '#ffc3bb'
    for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse((r() - 0.5) * w * 0.7, (r() - 0.5) * h * 0.7, 0.014, 0.01, r() * 3, 0, 7); g.fill() }
  })
  // 단무지
  block(0.01, 0.06, 0.24, 0.23, 0.05, '#fff01f', '#e6c900', (w, h) => {
    g.fillStyle = 'rgba(255,255,255,.55)'
    g.beginPath(); g.roundRect(-w / 2 + 0.035, -h / 2 + 0.03, w * 0.32, 0.03, 0.015); g.fill()
  })
  // 안쪽 밥알이 속재료 가장자리를 살짝 덮는다
  for (let i = 0; i < 90; i++) {
    const a = r() * 6.3
    const q = 0.44 + r() * 0.08
    grain(Math.cos(a) * q, Math.sin(a) * q, 0.95)
  }
  return c
}

export const seaweed = (seed = 5) => {
  const r = seeded(seed)
  const [c, g] = pad(1024, 1024)
  g.fillStyle = '#12241a'
  g.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 5200; i++) {
    g.strokeStyle = pick(r, ['#0b1811', '#1b3626', '#16301f', '#234631', '#0e2016'])
    g.globalAlpha = 0.5
    g.lineWidth = 1 + r() * 3
    const x = r() * 1024
    const y = r() * 1024
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 24); g.stroke()
  }
  g.globalAlpha = 1
  for (let i = 0; i < 150; i++) {
    g.save()
    g.translate(r() * 1024, r() * 1024)
    g.rotate(r() * 6.3)
    g.fillStyle = 'rgba(0,0,0,.45)'
    g.beginPath(); g.ellipse(2, 3, 11, 6, 0, 0, 7); g.fill()
    g.fillStyle = pick(r, ['#f3dca8', '#e8c987', '#fbeac0'])
    g.beginPath(); g.ellipse(0, 0, 10, 5.4, 0, 0, 7); g.fill()
    g.restore()
  }
  return c
}

export const wood = () => {
  const r = seeded(9)
  const [c, g] = pad(1024, 1024)
  g.fillStyle = '#eda75e'
  g.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 130; i++) {
    const x = r() * 1024
    g.strokeStyle = pick(r, ['#dc8f45', '#f6bd7c', '#d5863d', '#f2b26c'])
    g.globalAlpha = 0.45
    g.lineWidth = 2 + r() * 9
    g.beginPath(); g.moveTo(x, 0)
    g.bezierCurveTo(x + (r() - 0.5) * 60, 340, x + (r() - 0.5) * 60, 680, x + (r() - 0.5) * 30, 1024)
    g.stroke()
  }
  return c
}
