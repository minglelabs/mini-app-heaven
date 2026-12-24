// 낱말을 벽돌 칸으로 바꾼다. 줄마다 너비를 맞춰 포스터처럼 쌓는다. 낱말 속 '|' 와 빈칸은 줄을 바꾸는 자리다.
//   한글·한자·가나  한 글자가 한 줄. 자주 나오는 한글은 손으로 찍고, 나머지는 글꼴을 떠서 옮긴다.
//   라틴 글자       칸에 맞춰 그려 둔 본을 늘려, 몇 글자씩 한 줄로 묶는다.
//   그 밖의 글자    이어 쓰는 글자라 줄째로 글꼴을 떠서 옮긴다.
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

// 라틴 글자의 본. 줄 끝 숫자는 되풀이하는 수, * 는 키에 맞춰 늘어나는 줄.
const LATIN = Object.fromEntries(`
A .####. ######2 ##..##* ######3 ##..##*
B #####. ######2 ##..##* #####.3 ##..##* ######2 #####.
C .####. ######2 ##..##2 ##....* ##..##2 ######2 .####.
D #####. ######2 ##..##* ######2 #####.
E ######3 ##....* #####.3 ##....* ######3
F ######3 ##....* #####.3 ##....*
G .####. ######2 ##..##2 ##....* ##.###3 ##..##* ######2 .####.
H ##..##* ######3 ##..##*
I ##*
J ....##* ##..##3 ######2 .####.
K ##..##* ##.###2 #####.2 ####..2 #####.2 ##.###2 ##..##*
L ##....* ######3
M ##....##2 ###..###2 ########3 ##.##.##3 ##....##*
N ##..##* ###.##3 ######3 ##.###3 ##..##*
O .####. ######2 ##..##* ######2 .####.
P #####. ######2 ##..##* ######2 #####. ##....*
Q .####. ######2 ##..##* ##.###2 ######2 .#####
R #####. ######2 ##..##* ######2 #####.2 ##.###2 ##..##*
S .####. ######2 ##..##2 ##....* #####.2 .#####2 ....##* ##..##2 ######2 .####.
T ######3 ..##..*
U ##..##* ######2 .####.
V ##..##* .####.3 ..##..2
W ##....##* ##.##.##3 ########3 ###..###2 ##....##2
X ##..##* .####.2 ..##..2 .####.2 ##..##*
Y ##..##* ######2 .####.2 ..##..*
Z ######3 ....##* ...###2 ..###.2 .###..2 ###...2 ##....* ######3
0 .####. ######2 ##..##* ######2 .####.
1 ..##.. .###..2 ####..2 ..##..* ######3
2 .####. ######2 ##..##2 ....##* ...###2 ..###.2 .###..2 ##....* ######3
3 .####. ######2 ##..##2 ....##* ..####3 ....##* ##..##2 ######2 .####.
4 ##..##* ######3 ....##*
5 ######3 ##....* #####.2 ######2 ....##* ##..##2 ######2 .####.
6 .####. ######2 ##....* #####.2 ######2 ##..##* ######2 .####.
7 ######3 ....##* ...##.3 ..##..*
8 .####. ######2 ##..##* .####.3 ##..##* ######2 .####.
9 .####. ######2 ##..##* ######2 .#####2 ....##* ######2 .####.
! ##* ..1 ##2
? .####. ######2 ##..##2 ....##* ..###.2 ..##..2 ......1 ..##..2`.trim().split('\n').map((l) => [l[0], l.slice(2).split(' ')]))
// 글자 위아래에 붙는 표시
const MARKS = {
  '\u0301': ['...###', '..###.'], '\u0300': ['###...', '.###..'], '\u0302': ['..##..', '##..##'], '\u0303': ['.###.#', '#.###.'],
  '\u0308': ['##..##', '##..##'], '\u0306': ['##..##', '.####.'], '\u0309': ['..###.', '...##.', '..##..'], '\u030c': ['##..##', '..##..'],
  '\u0323': ['..##..', '..##..'], '\u0327': ['..##..', '.##...'],
}
const BELOW = '\u0323\u0327'
const HORN = '\u031b'

const spread = (rows, w) => rows.map((r) => Array.from({ length: w }, (_, x) => r[Math.floor(((x + 0.5) * r.length) / w)] === '#'))

/** 라틴 글자 하나를 너비 w, 높이 h 칸에 맞춘다. 붙은 표시까지 그 높이 안에 넣는다. */
const latin = (ch, w, h) => {
  const [base, ...marks] = ch.normalize('NFD')
  const over = marks.filter((m) => MARKS[m] && !BELOW.includes(m)).reverse().flatMap((m) => [...spread(MARKS[m], w), Array(w).fill(false)])
  const under = marks.filter((m) => BELOW.includes(m)).flatMap((m) => [Array(w).fill(false), ...spread(MARKS[m], w)])
  const rows = LATIN[base === 'Đ' ? 'D' : base].map((r) => ({ px: r.replace(/[\d*]$/, ''), n: Number(r.match(/\d$/)?.[0] ?? 1), free: r.endsWith('*') }))
  const free = rows.filter((r) => r.free)
  const high = h - over.length - under.length
  let room = Math.max(free.length, high - rows.reduce((s, r) => s + (r.free ? 0 : r.n), 0))
  free.forEach((r, i) => { r.n = Math.ceil(room / (free.length - i)); room -= r.n })
  const full = rows.flatMap((r) => Array.from({ length: r.n }, () => spread([r.px], w)[0]))
  const body = Array.from({ length: high }, (_, y) => [...full[Math.floor(((y + 0.5) * full.length) / high)]]) // 키가 모자라면 고르게 줄인다
  if (base === 'Đ') for (const y of [0, 1, 2]) body[(body.length >> 1) - 1 + y].fill(true, 0, Math.ceil(w * 0.6))
  if (marks.includes(HORN)) for (const y of [0, 1, 2]) body[y][w] = body[y][w + 1] = true
  return [...over, ...body, ...under]
}
const baseWidth = (ch) => {
  const [b, ...m] = ch.normalize('NFD')
  return b === 'Đ' ? 6 : LATIN[b][0].replace(/[\d*]$/, '').length + (m.includes(HORN) ? 2 : 0)
}
const sum = (a) => a.reduce((s, v) => s + v, 0)
const minWidth = (list) => sum(list.map(baseWidth)) + list.length - 1

/** 라틴 글자 한 줄. 남는 너비는 글자 너비에 비례해 나눠서 획 굵기를 고르게 한다. */
export const latinRow = (list, w, h) => {
  const base = list.map(baseWidth)
  const f = (w - list.length + 1) / sum(base)
  const grid = Array.from({ length: h }, () => Array(w).fill(false))
  let at = 0
  list.forEach((ch, i) => {
    const x = Math.round(at * f) + i
    at += base[i]
    const wide = Math.round(at * f) + i - x
    latin(ch, wide - (ch.normalize('NFD').includes(HORN) ? 2 : 0), h).forEach((r, y) => r.forEach((on, k) => on && (grid[y][x + k] = true)))
  })
  return grid
}

/** 글꼴로 쓴 글자를 칸으로 옮긴다. 획이 칸 경계에 걸쳐 흐려지지 않도록, 조금씩 밀고 늘려 보며 가장 또렷한 자리를 고른다. */
const trace = async (text, w, h, font) => {
  await document.fonts.load(font, text).catch(() => {})
  const S = 12
  const c = Object.assign(document.createElement('canvas'), { width: (w + 2) * S, height: (h + 2) * S })
  const g = c.getContext('2d', { willReadFrequently: true })
  g.font = font
  const m = g.measureText(text)
  const tw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight
  const th = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
  if (!tw || !th) return []
  const k = Math.min(w / tw, h / th)
  const gw = Math.min(w, Math.round(tw * k * 1.25))
  const gh = Math.min(h, Math.max(2, Math.round(th * k * 1.5)))
  let best = { score: -1 }
  for (const sx of [1, 0.97, 0.94, 0.91]) for (const sy of [1, 0.97, 0.94, 0.91]) {
    const kx = (gw * S * sx) / tw
    const ky = (gh * S * sy) / th
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, c.width, c.height)
    g.setTransform(kx, 0, 0, ky, S + m.actualBoundingBoxLeft * kx + ((1 - sx) * gw * S) / 2, S + m.actualBoundingBoxAscent * ky + ((1 - sy) * gh * S) / 2)
    g.fillText(text, 0, 0)
    const d = g.getImageData(0, 0, c.width, c.height).data
    const add = new Float64Array((c.width + 1) * (c.height + 1)) // 넓이를 바로 더하기 위한 누적합
    for (let y = 0; y < c.height; y++) for (let x = 0, row = 0; x < c.width; x++) {
      row += d[(y * c.width + x) * 4 + 3] / 255
      add[(y + 1) * (c.width + 1) + x + 1] = add[y * (c.width + 1) + x + 1] + row
    }
    const at = (x, y) => add[y * (c.width + 1) + x]
    for (let oy = -6; oy <= 6; oy += 2) for (let ox = -6; ox <= 6; ox += 2) {
      const a = Array.from({ length: gh }, (_, j) => Array.from({ length: gw }, (_, i) => {
        const x = S + i * S + ox
        const y = S + j * S + oy
        return (at(x + S, y + S) - at(x, y + S) - at(x + S, y) + at(x, y)) / (S * S)
      }))
      const score = sum(a.flat().map((v) => Math.abs(v - 0.5)))
      if (score > best.score) best = { score, a }
    }
  }
  const grid = best.a.map((r) => r.map((v) => v > 0.5))
  while (grid.length && !grid[0].some(Boolean)) grid.shift()
  while (grid.length && !grid.at(-1).some(Boolean)) grid.pop()
  return grid
}

const HANGUL = /\p{Script=Hangul}/u
const HAN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u
const isLatin = (ch) => LATIN[ch.normalize('NFD')[0]] || ch[0] === 'Đ'

/** 낱말을 줄로 나눈다. 줄 하나는 글자 목록이다. */
export const toRows = (word) => {
  const parts = word.toUpperCase().split(/[|\s]+/).filter(Boolean)
  return parts.flatMap((part) => {
    const list = [...new Intl.Segmenter().segment(part)].map((s) => s.segment).slice(0, 12)
    if (HANGUL.test(part) || HAN.test(part)) return list.slice(0, 4).map((ch) => [ch])
    if (/\p{Script=Arabic}/u.test(part)) return [list]
    const n = parts.length > 1 || list.length < 4 ? Math.ceil(list.length / 4) : list.length < 9 ? 2 : 3
    return Array.from({ length: n }, (_, i) => list.slice(Math.ceil((list.length * i) / n), Math.ceil((list.length * (i + 1)) / n)))
  }).slice(0, 4)
}

const BRICKS = 570 // 앞에서 본 칸 수의 한도

/** 세로로 쌓은 줄들의 칸 좌표. x 는 가운데가 0, y 는 바닥이 0. 손으로 찍은 글자의 '-' 줄은 반 칸 띄우기. */
export const toCells = async (word) => {
  const rows = toRows(word)
  const all = rows.flat().join('')
  const allLatin = rows.flat().every(isLatin)
  let w = 22
  let h = Math.floor(Math.max(9, Math.min(24, BRICKS / (rows.length * w * 0.66))))
  let font = '200px Heaven'
  if (allLatin) {
    w = Math.max(17, ...rows.map(minWidth))
    h = Math.floor(Math.max(9, Math.min(24, BRICKS / (rows.length * w * 0.66), (w * 1.9) / rows.length)))
  } else if (HANGUL.test(all)) {
    w = h = 16
    font = '200px "Black Han Sans"'
  } else if (HAN.test(all)) { // 획이 많은 글자는 가는 글꼴을 떠야 뭉개지지 않는다
    w = h = [0, 20, 20, 18, 16][rows.length]
    font = '500 200px system-ui, sans-serif'
  }
  const cells = []
  let base = 0
  for (const [i, list] of [...rows].reverse().entries()) {
    const text = list.join('')
    const grid = HAND[text]
      ? HAND[text].trim().split('\n').map((r) => r === '-' ? null : [...r].map((c) => c === '#'))
      : allLatin ? latinRow(list, w, h)
        : await trace(text, w, h, font)
    let y = 0
    for (const r of [...grid].reverse()) {
      if (!r) { y += 0.6; continue }
      r.forEach((on, x) => on && cells.push({ x: x - (r.length - 1) / 2, y: base + y, ch: i }))
      y++
    }
    base += y + 1.5
  }
  return cells
}
