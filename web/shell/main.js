import { Feed } from './feed.js'
import { icon } from './icons.js'
import { myApps } from './store.js'
import { openCreate } from './create.js'

const $ = (s) => document.querySelector(s)
$('#level i').innerHTML = icon.logo
$('#nudge i').innerHTML = icon.logo
$('#up').insertAdjacentHTML('afterbegin', icon.plus)

const [builtin, mine] = await Promise.all([
  fetch('apps/index.json').then((r) => r.json()),
  myApps().catch(() => []),
])
const apps = [builtin[0], ...mine.reverse(), ...builtin.slice(1)]

let shown = -1
const feed = new Feed($('#feed'), apps, {
  onFloor(i, app) {
    if (i === shown) return
    shown = i
    $('#level b').textContent = i + 1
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
window.heavenFeed = feed
