// 플레이 스토어용 화면(1080×1920)과 대표 그림(1024×500)을 실제 앱 화면에서 만든다: npm start 를 켠 채 node app/store/android.mjs
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const out = (f) => join(import.meta.dirname, 'android', f)
const url = process.env.URL ?? 'http://localhost:4180'
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist',
  // 미니앱 iframe 이 다른 프로세스로 떨어지면 화면 배율이 어긋난다 (promo/capture/browser.mjs)
  '--disable-site-isolation-trials', '--disable-features=IsolateOrigins,site-per-process,IsolateSandboxedIframes'] })
const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, locale: 'en-US' })
await page.addInitScript(() => localStorage.setItem('nudged', '1'))
await page.goto(url)
const tap = (x, y) => page.mouse.click(x, y)
const next = async () => { await page.evaluate(() => heavenFeed.settle(heavenFeed.current + 1)); await page.waitForTimeout(1800) }
await page.waitForTimeout(2500)
await tap(120, 200); await page.waitForTimeout(250); await tap(240, 330); await page.waitForTimeout(420)
await page.screenshot({ path: out('1.png') })
await next()
for (let i = 0; i < 6; i++) { await page.waitForTimeout(820); await tap(180, 300) }
await page.waitForTimeout(500)
await page.screenshot({ path: out('2.png') })
await next(); await next()
await page.waitForTimeout(1500)
await page.screenshot({ path: out('3.png') })
await next()
await tap(180, 260); await page.waitForTimeout(120); await tap(290, 330); await page.waitForTimeout(260)
await page.screenshot({ path: out('4.png') })
await next()
await page.waitForTimeout(3000)
await page.screenshot({ path: out('5.png') })
await page.click('#up'); await page.waitForTimeout(900)
await page.screenshot({ path: out('6.png') })

const img = (f) => `data:image/png;base64,${readFileSync(out(f)).toString('base64')}`
const flat = await chromium.launch({ channel: 'chrome' })
const card = await flat.newPage({ viewport: { width: 1024, height: 500 } })
await card.goto(url)
await card.setContent(`<link rel="stylesheet" href="${url}/vendor/fonts.css"><style>
  body { margin: 0; width: 1024px; height: 500px; overflow: hidden; background: #ff5a1f; color: #fff; font-family: Heaven }
  h1 { position: absolute; left: 60px; top: 128px; margin: 0; font: 400 86px/.98 Heaven } p { position: absolute; left: 64px; top: 402px; margin: 0; font: 400 31px/1 Heaven }
  img { position: absolute; width: 214px; border-radius: 26px }
</style><h1>Mini<br>App<br>Heaven</h1><p>Swipe up. Play now.</p>
<img src="${img('5.png')}" style="left:408px;top:104px;transform:rotate(-7deg)"><img src="${img('4.png')}" style="left:776px;top:104px;transform:rotate(7deg)"><img src="${img('3.png')}" style="left:592px;top:52px">`)
await card.evaluate(() => document.fonts.ready); await card.waitForTimeout(600)
await card.screenshot({ path: out('feature.png') })
await browser.close(); await flat.close()
