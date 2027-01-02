import { bar, native, WEB } from './native.js'
import { Feed } from './feed.js'
import { icon } from './icons.js'
import { myApps } from './store.js'
import { openCreate } from './create.js'
import { LANGS, lang, setLang, t } from './i18n.js'

const $ = (s) => document.querySelector(s)
$('#level i').innerHTML = icon.logo
$('#nudge i').innerHTML = icon.logo
$('#up').insertAdjacentHTML('afterbegin', icon.plus)
$('#lang').insertAdjacentHTML('afterbegin', icon.globe)

const [builtin, mine] = await Promise.all([
  fetch('apps/index.json').then((r) => r.json()),
  myApps().catch(() => []),
])
const mix = (list, mine) => [list[0], ...mine, ...list.slice(1)]
// 공개 서버의 목록에는 지문(v)이 있다. 지문이 든 주소의 파일은 브라우저가 오래 간직해서 다음에는 바로 켜진다
const from = (base, app) => ({ ...app, src: `${base}v/${app.v}/${app.src ?? `apps/${app.id}/`}` })
const apps = mix(native ? builtin : builtin.map((app) => (app.v ? from('', app) : app)), mine.reverse())

let shown = -1
let shownApp
const level = () => ($('#level span').textContent = t('floor', { n: shown + 1 }))
const feed = new Feed($('#feed'), apps, {
  onFloor(i, app) {
    if (i === shown && app === shownApp) return // 지우고 나면 같은 층에 다른 앱이 온다
    shown = i
    shownApp = app
    level()
    bar(app.color, app.ink ?? '#1b1713')
    document.body.style.setProperty('--c', app.color)
    document.body.style.setProperty('--ink', app.ink ?? '#1b1713')
    if (i > 0) {
      $('#nudge').hidden = true
      localStorage.setItem('nudged', '1')
    }
  },
  onEnd: () => nudge(),
})
// 처음 온 사람이 한 판 놀고 나면(또는 한참 머물면) 넘기는 법을 알려준다
const nudge = () => ($('#nudge').hidden = Boolean(localStorage.getItem('nudged')))
setTimeout(nudge, 12000)
$('#up').onclick = () => openCreate((app) => feed.insertNext(app))

// ── 언어 ─────────────────────────────────────────────────────────
const words = () => {
  level()
  $('#up span').textContent = t('post')
  $('#nudge span').textContent = t('nudge')
  $('#lang select').ariaLabel = t('language')
}
const picker = $('#lang select')
picker.append(...Object.entries(LANGS).map(([code, name]) => new Option(name, code, false, code === lang)))
picker.onchange = () => {
  localStorage.setItem('lang', picker.value)
  setLang(picker.value)
  words()
  feed.rebuild()
}
words()
window.heavenFeed = feed

// ── 폰 앱에서 새 미니앱 받기 ─────────────────────────────────────
// 앱 안에 든 것으로 바로 시작하고, 그동안 웹의 목록을 받는다. 앱 안의 것과 지문(v)이 다른 미니앱만 웹에서 연다.
const swap = (list) => feed.refresh(mix(list, feed.apps.filter((a) => a.mine)))
const renew = async () => {
  const list = await fetch(`${WEB}apps/index.json`, { signal: AbortSignal.timeout(10_000) }).then((r) => r.ok && r.json()).catch(() => null)
  if (!Array.isArray(list) || !list.length) return
  swap(list.map((app) => (builtin.some((b) => b.id === app.id && b.v === app.v) ? app : from(WEB, app))))
}
if (native) {
  renew()
  addEventListener('online', renew)
  addEventListener('offline', () => swap(builtin))
}
