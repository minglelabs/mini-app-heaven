// 글자를 네모 칸으로 바꾼다. 자주 나오는 글자는 손으로 찍고, 나머지는 폰트를 칸에 맞춰 뜬다.
const HAND = {
  월: `
..#######....####
.#########...####
.###...###...####
.#########...####
..#######....####
-
############.####
############.####
....####.########
....####.....####
-
.################
.............####
.################
.####............
.################`,
  요: `
....#########....
..#############..
.#####.....#####.
.####.......####.
.####.......####.
.#####.....#####.
..#############..
....#########....
-
...####...####...
...####...####...
...####...####...
...####...####...
#################
#################`,
  일: `
..########...####
.##########..####
.####..####..####
.###....###..####
.####..####..####
.##########..####
..########...####
.............####
-
.################
.............####
.################
.####............
.################
.################`,
}
const N = 16

const trace = async (ch) => {
  await document.fonts.load('200px "Black Han Sans"', ch).catch(() => {})
  const S = 16
  const size = N * S
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size })
  const g = c.getContext('2d', { willReadFrequently: true })
  g.font = '400px "Black Han Sans", Pretendard, sans-serif'
  const m = g.measureText(ch)
  const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight
  const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
  if (!w || !h) return []
  const k = Math.min(size / w, size / h)
  const kx = Math.min(size / w, k * 1.25)
  const ky = Math.min(size / h, k * 1.25)
  g.setTransform(kx, 0, 0, ky, m.actualBoundingBoxLeft * kx + (size - w * kx) / 2, m.actualBoundingBoxAscent * ky + (size - h * ky) / 2)
  g.fillText(ch, 0, 0)
  const d = g.getImageData(0, 0, size, size).data
  return Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => {
    let a = 0
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) a += d[((y * S + j) * size + x * S + i) * 4 + 3]
    return a / (S * S * 255) > 0.6
  }))
}

/** 세로로 쌓은 글자들의 칸 좌표. x 는 가운데가 0, y 는 바닥이 0. 손으로 찍은 글자의 '-' 줄은 반 칸 띄우기. */
export const toCells = async (word) => {
  const cells = []
  let base = 0
  for (const [row, ch] of [...word].reverse().entries()) {
    const grid = HAND[ch]
      ? HAND[ch].trim().split('\n').map((r) => r === '-' ? null : [...r].map((c) => c === '#'))
      : await trace(ch)
    let y = 0
    for (const r of [...grid].reverse()) {
      if (!r) { y += 0.6; continue }
      r.forEach((on, x) => on && cells.push({ x: x - (r.length - 1) / 2, y: base + y, ch: row }))
      y++
    }
    base += y + 1.5
  }
  return cells
}
