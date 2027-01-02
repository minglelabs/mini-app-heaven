// AdSlop(github.com/minglelabs/adslop) 의 게임을 피드로 가져온다. 게임이 바뀌면 다시 실행한다.
//   node scripts/adslop/import.mjs <adslop 의 site 폴더> <three r128 의 three.min.js>
// 남의 광고 영상은 AdSlop 레포에도 없고 여기서도 다루지 않는다.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [site, three] = process.argv.slice(2)
const here = import.meta.dirname
const apps = join(here, '../../web/apps')
const out = join(apps, 'adslop')
const read = (f) => readFileSync(join(site, f), 'utf8')

// 층 순서. [칸, 게임 파일, 맵, 손짓, 바탕색]
const FLOORS = [
  ['hole', 'hole', '', '#a9cf8f'], ['wheat', 'shooter', 'cannon.14', '#efd28a'],
  ['castle', 'castle', '', '#b9d98a'], ['ice', 'ice', '', '#bfe6fb'], ['gorge', 'shooter', 'cannon.4', '#e8c79a'],
  ['king', 'king', '', '#d9c6a5'], ['gear', 'gear', '', '#cfe08e'], ['gold', 'shooter', 'cannon.13', '#ffd97a'],
  ['pour', 'pour', '', '#e6dccb'], ['hedge', 'shooter', 'cannon.12', '#b7dc9a'], ['hill', 'wool', 'hill', '#c4e3a1'],
  ['rift', 'shooter', 'cannon.10', '#e3c7b0'], ['carjam', 'carjam', '', '#cdd3dc'], ['burg', 'shooter', 'cannon.11', '#c6e6f7'],
  ['cart', 'cart', '', '#f0c9a0'], ['pier', 'shooter', 'cannon.9', '#c3dcec'], ['sea', 'wool', 'sea', '#a9def0'],
  ['watch', 'shooter', 'cannon.7', '#e4d3a4'], ['net', 'net', '', '#bfe2f5'], ['skull', 'shooter', 'cannon.8', '#d8cbb8'],
  ['army', 'army', '', '#cfd9e6'], ['keg', 'shooter', 'cannon.6', '#dfc9a6'], ['wool', 'wool', '', '#f3cfdc'],
  ['cliff', 'shooter', 'cannon.2', '#e6c4a0'], ['bridge', 'bridge', '', '#c9d0d8'], ['fork', 'shooter', 'cannon.5', '#cfe0a8'],
  ['horde', 'horde', '', '#c2dc9c'], ['sand', 'shooter', 'cannon', '#f2d8a0'], ['pumpkin', 'pumpkin', '', '#ffc58a'],
  ['snow', 'shooter', 'cannon.3', '#d5ebf8'],
]
// 좌우나 두드리기만 쓰는 게임은 화면 어디서나 위로 밀어 넘긴다. 나머지는 아래 정보 칸을 민다
const TOUCH = { shooter: 'x', army: 'x', bridge: 'x', cart: 'x', pour: 'x', wool: 'tap', carjam: 'tap' }

// AdSlop 에 없는 여섯 언어. words.txt 한 줄 = 영어|es|pt|fr|de|it|hi
const MORE = ['es', 'pt', 'fr', 'de', 'it', 'hi']
const words = new Map(readFileSync(join(here, 'words.txt'), 'utf8').trim().split('\n').map((l) => l.split('|')).map(([en, ...rest]) => [en, rest]))
const UNUSED = new Set(['pick', 'menu', 'back', 'cannonAd']) // 맵 고르는 화면. 피드에서는 나오지 않는다

/** I18N = { … } 이 끝나는 자리와 그 내용. */
const i18n = (html, name, from = html.indexOf('{', html.search(/const I18N ?=/))) => {
  let depth = 0
  let quote = ''
  for (let i = from; i < html.length; i++) {
    const c = html[i]
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = '' }
    else if ('"\'`'.includes(c)) quote = c
    else if (c === '{') depth++
    else if (c === '}' && !--depth) return { end: i + 1, all: new Function(`return ${html.slice(from, i + 1)}`)() }
  }
  throw new Error(`${name}: I18N 을 찾지 못했다`)
}
const translate = (en, k, name) => {
  const w = words.get(en)
  if (!w) throw new Error(`${name}: words.txt 에 없는 말 "${en}"`)
  return w[k]
}
const swap = (html, from, to, name) => {
  if (!(from instanceof RegExp ? from.test(html) : html.includes(from))) throw new Error(`${name}: 바뀌었다 ${from}`)
  return html.replaceAll(from, () => to)
}

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
for (const d of ['bridge', 'cannon', 'cart', 'gear', 'hole', 'king', 'wool']) {
  cpSync(join(site, 'assets', d), join(out, 'assets', d), { recursive: true, filter: (f) => !/\/(pick_[^/]*|[^/]*\.mp4|\.DS_Store)$/.test(f) })
}
cpSync(three, join(out, 'three.r128.min.js'))
cpSync(join(here, 'bridge.js'), join(out, 'bridge.js'))
writeFileSync(join(out, 'frame.js'), swap(read('frame.js'), 'parent.postMessage({adslop:', 'adslopSays({adslop:', 'frame.js'))

for (const game of new Set(FLOORS.map((f) => f[1]))) {
  const name = `${game}.html`
  let html = read(name)
  const { end, all } = i18n(html, name)
  // 나중에 덧붙인 말: for(const[l,t]of Object.entries({언어: [말…]}))['열쇠'…].forEach(…)
  for (const m of html.matchAll(/for\(const\[l,t\]of Object\.entries\(/g)) {
    const late = i18n(html, name, m.index + m[0].length)
    const keys = /^\)\)(\[[^\]]*\])\.forEach/.exec(html.slice(late.end))
    if (!keys) throw new Error(`${name}: 덧붙인 말을 읽지 못했다`)
    new Function(`return ${keys[1]}`)().forEach((key, i) => (all.en[key] = late.all.en[i]))
  }
  const extra = Object.fromEntries(MORE.map((lang, k) => [lang,
    Object.fromEntries(Object.entries(all.en).filter(([key]) => !UNUSED.has(key)).map(([key, en]) => [key, translate(en, k, name)]))]))
  html = `${html.slice(0, end)};Object.assign(I18N,${JSON.stringify(extra)})${html.slice(end)}`
  html = swap(html, "new URLSearchParams(location.search).get('lang')", 'heaven.lang', name)
  html = swap(html, 'parent.postMessage({adslop:', 'adslopSays({adslop:', name)
  // 여는 영상은 쓰지 않는다. 넘기자마자 손이 움직여야 한다
  if (game === 'king') html = swap(html, 'const FILM=ART.film,', 'const FILM=null,', name)
  if (game === 'shooter') html = swap(html, 'if(skip)dropFilm();else rollFilm();', 'dropFilm();', name)
  html = html.replaceAll('/assets/', 'assets/').replace(/url\(assets\/cannon\/pick_[^)]*\)/g, 'none')
  html = html.replace(/<script[^>]*cdnjs[^>]*three\.min\.js[^>]*>/, '<script src="three.r128.min.js">')
  html = html.replace(/<video /g, '<video crossorigin="anonymous" ')
  html = html.replace(/<meta name="(claude:search|description|viewport)"[^>]*>\n?/g, '')
  html = swap(html, '<head>', `<head>
<script src="../../sdk/heaven.js" data-touch="${TOUCH[game] ?? 'all'}"></script>
<script src="bridge.js"></script>
<script src="frame.js"></script>`, name)
  if (/https?:\/\/(?!www\.w3\.org)/.test(html.replace(/\/\/[^\n]*https?:[^\n]*/g, ''))) console.warn(`${name}: 바깥 주소가 남아 있다`)
  writeFileSync(join(out, name), html)
}

// 피드 목록. 이름은 AdSlop 홈의 말을 쓰고 여섯 언어만 더한다
const { all } = i18n(read('index.html'), 'index.html')
const LANGS = ['en', 'ko', 'ja', 'zh-Hans', 'zh-Hant', ...MORE, 'vi', 'th', 'id', 'ar']
const list = JSON.parse(readFileSync(join(apps, 'index.json'), 'utf8')).filter((a) => !a.src?.startsWith('apps/adslop/'))
for (const [id, game, map, color] of FLOORS) {
  const en = all.en[`${id}Name`]
  list.push({
    id: `adslop-${id}`, src: `apps/adslop/${game}.html?feed=1${map && `&m=${map}`}`, below: true, color, ink: '#1f1a14',
    title: Object.fromEntries(LANGS.map((l) => [l, MORE.includes(l) ? translate(en, MORE.indexOf(l), id) : all[l][`${id}Name`]])),
  })
}
writeFileSync(join(apps, 'index.json'), `${JSON.stringify(list, null, 2)}\n`)
console.log(`${FLOORS.length}층, 게임 ${new Set(FLOORS.map((f) => f[1])).size}개`)
