import { chromium } from 'playwright-core'
// 언어별로 끝 화면·버튼·위로 넘기기를 본다: <lang> <W> <H> <out>
const [lang, W, H, out] = process.argv.slice(2)
const list = await (await fetch('http://localhost:4181/apps/index.json')).json()
const seen = new Set()
const all = list.filter((a) => { const g = a.src?.match(/adslop\/(\w+)/)?.[1]; return g && !seen.has(g) && seen.add(g) })
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=metal', '--disable-features=IsolateSandboxedIframes,IsolateOrigins,site-per-process', '--disable-site-isolation-trials'] })
const p = await b.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
const errs = []
p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 200)))
await p.addInitScript((l) => { try { localStorage.setItem('lang', l) } catch {} }, lang)
await p.route('**/apps/index.json', (r) => r.fulfill({ json: [list[0], ...all] }))
await p.goto('http://localhost:4181/')
const cdp = await p.context().newCDPSession(p)
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
for (let i = 0; i < all.length; i++) {
  const el = p.locator('.floor').filter({ has: p.locator(`iframe[src="${all[i].src}"]`) }).first()
  await el.waitFor({ state: 'attached' })
  await el.evaluate((e) => new Promise((r) => { const t = setInterval(() => e.classList.contains('ready') && (clearInterval(t), r()), 30); setTimeout(r, 9000) }))
  await p.keyboard.press('ArrowDown')
  await p.waitForTimeout(700)
  const fr = p.frames().find((f) => f.url().includes(all[i].src))
  await fr.evaluate(() => {
    if (typeof cur !== 'undefined') return showEnd({ win: false, text: Object.entries(I18N[LANG]).filter(([k]) => /Lose\d+/.test(k)).map((x) => x[1]).sort((a, b) => b.length - a.length)[0], main: tr('retry'), delay: 0 })
    if (typeof finish === 'function') return finish(false)
    if (typeof game !== 'undefined') game.state = 'lose'
    showEnd(false)
  }).catch((e) => errs.push(`${all[i].id} ${String(e).slice(0, 160)}`))
  await p.waitForTimeout(1300)
  const at = () => fr.evaluate(() => { const e = document.getElementById('end'), b = document.getElementById('endB'), r = b.getBoundingClientRect(), all = [...e.querySelectorAll('*')].filter((x) => x.offsetHeight && x.textContent.trim()).map((x) => x.getBoundingClientRect()); return { on: getComputedStyle(e).display !== 'none', x: r.x + r.width / 2, y: r.y + r.height / 2, over: all.some((r) => r.top < -1 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1) } })
  const a = await at()
  await p.screenshot({ path: `${out}/${lang}-${all[i].id}.jpg`, type: 'jpeg', quality: 70 })
  const box = await el.locator('iframe').boundingBox()
  await p.touchscreen.tap(box.x + a.x, box.y + a.y)
  await p.waitForTimeout(500)
  const c = await at()
  const ended = await el.evaluate((e) => e.classList.contains('ended'))
  // 게임 화면을 위로 밀었다가 다시 아래로 (좌우·두드리기 게임만 넘어가야 한다)
  const floor = () => p.evaluate(() => document.querySelector('#bar').innerText.replace(/\s+/g, ' '))
  const f0 = await floor()
  await touch('touchStart', W / 2, H * .6)
  for (let k = 1; k <= 8; k++) { await touch('touchMove', W / 2, H * .6 - k * 28); await p.waitForTimeout(16) }
  await touch('touchEnd'); await p.waitForTimeout(700)
  const moved = (await floor()) !== f0
  if (moved) { await p.keyboard.press('ArrowUp'); await p.waitForTimeout(500) }
  console.log(lang, all[i].id.padEnd(16), 'end', a.on, 'over', a.over, 'ended', ended, 'again', !c.on, 'swipe', moved)
}
console.log(lang, errs.length ? errs.join('\n') : 'no errors')
await b.close()
