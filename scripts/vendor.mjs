// 웹앱이 쓰는 외부 라이브러리와 폰트를 web/vendor 에 모은다. 의존성을 올렸을 때만 다시 실행한다.
import { build } from 'esbuild'
import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'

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

let css = ''
for (const f of ['bagel-fat-one', 'black-han-sans']) {
  const dir = `node_modules/@fontsource/${f}`
  const src = await readFile(`${dir}/index.css`, 'utf8')
  const used = [...src.matchAll(/files\/([\w-]+\.woff2)/g)].map((m) => m[1])
  for (const name of new Set(used)) await cp(`${dir}/files/${name}`, `${out}/fonts/${name}`)
  css += src.replace(/,\s*url\([^)]*\.woff\)\s*format\('woff'\)/g, '').replaceAll('./files/', './fonts/')
  await cp(`${dir}/LICENSE`, `${out}/fonts/${f}.LICENSE.txt`)
}
await writeFile(`${out}/fonts.css`, css.replace(/\/\*[^*]*\*\/\s*/g, ''))
await cp('node_modules/three/LICENSE', `${out}/three.LICENSE.txt`)
await cp('node_modules/@dimforge/rapier3d-compat/LICENSE', `${out}/rapier.LICENSE.txt`)
