import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=metal', '--disable-features=IsolateSandboxedIframes,IsolateOrigins,site-per-process', '--disable-site-isolation-trials'] })
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
const log = new Map()
p.on('console', (m) => /error|warning/.test(m.type()) && log.set(m.text().slice(0, 160), (log.get(m.text().slice(0, 160)) ?? 0) + 1))
p.on('pageerror', (e) => log.set(String(e).slice(0, 160), 1))
await p.goto('http://localhost:4181/')
const slow = []
for (let i = 1; i <= 36; i++) {
  await p.waitForTimeout(900)
  await p.keyboard.press('ArrowDown')
  const t = Date.now()
  await p.waitForFunction((n) => [...document.querySelectorAll('.floor')].filter((f) => Math.abs(new DOMMatrix(getComputedStyle(f).transform).f) < 5).some((f) => f.classList.contains('ready')), i, { timeout: 8000 }).catch(() => slow.push(`${i} timeout`))
  if (Date.now() - t > 1000) slow.push(`${i}: ${Date.now() - t}`)
}
console.log('floors', (await p.innerText('#bar')).replace(/\s+/g, ' '), 'frames', p.frames().length, 'slow', slow.join() || 'none')
console.log([...log].map(([k, n]) => `${n}x ${k}`).join('\n') || 'no warnings')
await b.close()
