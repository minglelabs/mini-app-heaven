import { bar } from './native.js'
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
const apps = [builtin[0], ...mine.reverse(), ...builtin.slice(1)]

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
