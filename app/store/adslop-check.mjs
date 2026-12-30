import { chromium } from 'playwright-core'
const [from, to, out, lang='en', W=390, H=844] = process.argv.slice(2)
const list = await (await fetch('http://localhost:4181/apps/index.json')).json()
const all = list.filter((a) => a.src).slice(+from, +to)
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=metal', '--disable-features=IsolateSandboxedIframes,IsolateOrigins,site-per-process', '--disable-site-isolation-trials'] })
await Promise.all([0].map(async () => {
  const p = await b.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  let at = ''
  const errs = []
  p.on('console', (m) => m.type() === 'error' && errs.push(`${at}: ${m.text().slice(0, 200)}`))
  p.on('pageerror', (e) => errs.push(`${at}: ${String(e).slice(0, 200)}`))
  await p.addInitScript((l) => { try { localStorage.setItem('lang', l) } catch {} }, lang)
  await p.route('**/apps/index.json', (r) => r.fulfill({ json: [list[0], ...all] }))
  await p.goto('http://localhost:4181/')
  for (let i = 0; i < all.length; i++) {
    at = all[i].id
    const t0 = Date.now()
    const el = p.locator('.floor').filter({ has: p.locator(`iframe[src="${all[i].src}"]`) }).first()
    await el.waitFor({ state: 'attached' })
    const ok = await el.evaluate((e) => new Promise((r) => { const t = setInterval(() => e.classList.contains('ready') && (clearInterval(t), r(true)), 30); setTimeout(() => r(false), 9000) }))
    const ms = Date.now() - t0
    await p.keyboard.press('ArrowDown')
    await p.waitForTimeout(900)
    await p.screenshot({ path: `${out}/${at}-1.jpg`, type: 'jpeg', quality: 70 })
    const cdp = await p.context().newCDPSession(p)
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
    await touch('touchStart', W * .5, H * .62)
    for (let k = 1; k <= 12; k++) { await touch('touchMove', W * .5 + k * 9, H * .62 + 3); await p.waitForTimeout(25) }
    await p.waitForTimeout(1200)
    await touch('touchEnd')
    await p.waitForTimeout(1500)
    await p.screenshot({ path: `${out}/${at}-2.jpg`, type: 'jpeg', quality: 70 })
    const fr = p.frames().find((f) => f.url().includes(all[i].src))
    const info = await fr?.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 700 ? requestAnimationFrame(f) : r({ fps: Math.round(n / .7), lang: LANG }) }; f() })).catch((e) => String(e).slice(0, 120))
    console.log(at, ok ? 'ready' : 'NOT READY', ms, JSON.stringify(info))
  }
  console.log(errs.length ? errs.join('\n') : 'no errors')
}))
await b.close()
