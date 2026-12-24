// 웹앱이 쓰는 외부 라이브러리와 폰트를 web/vendor 에 모은다. 의존성을 올렸을 때만 다시 실행한다.
import { build } from 'esbuild'
import { cp, mkdir, writeFile, rm } from 'node:fs/promises'

const out = 'web/vendor'
await rm(out, { recursive: true, force: true })
await mkdir(`${out}/fonts`, { recursive: true })

const common = { bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'none', logLevel: 'error' }
await build({
  ...common,
  outfile: `${out}/three.js`,
  stdin: {
    resolveDir: '.',
    contents: `
      export * from 'three'
      export { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
      export { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
      export { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
    `,
  },
})
await build({
  ...common,
  outfile: `${out}/rapier.js`,
  stdin: { resolveDir: '.', contents: `export { default } from '@dimforge/rapier3d-compat'` },
})

// ── 글꼴 ────────────────────────────────────────────────────────
// 화면에 크게 나오는 글자는 전부 'Heaven' 이라는 한 이름을 쓴다. 문자마다 둥글고 두꺼운 글꼴을 골라 묶어 두어서,
// 미니앱은 언어를 몰라도 된다. 한자는 일본 글꼴이 기본이고 중국어일 때 fonts.zh.css 가 덮는다. 베트남어는 fonts.vi.css.
const LATIN = [[0x20, 0x24f], [0x2000, 0x206f], [0x20a0, 0x20bf], [0x2100, 0x22ff]]
const HANGUL = [[0x1100, 0x11ff], [0x3130, 0x318f], [0xac00, 0xd7a3]]
const HAN = [[0x3000, 0x30ff], [0x31f0, 0x31ff], [0x3400, 0x9fff], [0xf900, 0xfaff], [0xff00, 0xffef]]
const FONTS = [
  // [넣을 파일, 글꼴@버전, 굵기, 쓸 문자, 이름]
  ['fonts', 'baloo-bhaijaan-2@5.3.1', 800, [[0x600, 0x6ff], [0x750, 0x77f], [0xfb50, 0xfdff], [0xfe70, 0xfeff]], 'Heaven'],
  ['fonts', 'baloo-2@5.3.1', 800, [[0x900, 0x97f], [0x1cd0, 0x1cff], [0xa8e0, 0xa8ff]], 'Heaven'],
  ['fonts', 'mitr@5.3.1', 700, [[0xe00, 0xe7f]], 'Heaven'],
  ['fonts', 'mochiy-pop-one@5.3.1', 400, HAN, 'Heaven'],
  ['fonts', 'bagel-fat-one@5.3.1', 400, [...LATIN, ...HANGUL], 'Heaven'],
  ['fonts', 'black-han-sans@5.3.1', 400, HANGUL, 'Black Han Sans'],
  ['fonts.zh', 'chiron-goround-tc@5.3.2', 900, HAN, 'Heaven'],
  ['fonts.vi', 'baloo-2@5.3.1', 800, [...LATIN, [0x300, 0x36f], [0x1ea0, 0x1eff]], 'Heaven'],
]
const get = async (path) => {
  const r = await fetch(`https://cdn.jsdelivr.net/npm/@fontsource/${path}`)
  if (!r.ok) throw new Error(`${r.status} ${path}`)
  return Buffer.from(await r.arrayBuffer())
}
const hex = (n) => n.toString(16)
const clip = (ranges, allow) => ranges.split(',').flatMap((r) => {
  const [a, b = a] = r.trim().slice(2).split('-').map((x) => parseInt(x, 16))
  return allow.map(([lo, hi]) => [Math.max(a, lo), Math.min(b, hi)]).filter(([x, y]) => x <= y)
}).map(([x, y]) => (x === y ? `U+${hex(x)}` : `U+${hex(x)}-${hex(y)}`))

const sheets = {}
for (const [sheet, pkg, weight, allow, family] of FONTS) {
  const name = pkg.split('@')[0]
  const jobs = []
  for (const [face] of (await get(`${pkg}/${weight}.css`)).toString().matchAll(/@font-face \{[^}]*\}/g)) {
    const file = face.match(/files\/([\w-]+\.woff2)/)[1]
    const range = clip(face.match(/unicode-range: ([^;]+);/)[1], allow)
    if (!range.length) continue
    sheets[sheet] = `${sheets[sheet] ?? ''}@font-face{font-family:'${family}';font-display:swap;src:url(fonts/${file}) format('woff2');unicode-range:${range}}\n`
    jobs.push(get(`${pkg}/files/${file}`).then((d) => writeFile(`${out}/fonts/${file}`, d)))
  }
  await Promise.all([...jobs, get(`${pkg}/LICENSE`).then((d) => writeFile(`${out}/fonts/${name}.LICENSE.txt`, d))])
}
for (const [sheet, css] of Object.entries(sheets)) await writeFile(`${out}/${sheet}.css`, css)

await cp('node_modules/three/LICENSE', `${out}/three.LICENSE.txt`)
await cp('node_modules/@dimforge/rapier3d-compat/LICENSE', `${out}/rapier.LICENSE.txt`)
