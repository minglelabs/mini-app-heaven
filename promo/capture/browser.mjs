// 앱을 가상 시계로 한 프레임씩 돌려 녹화한다. 실제 앱을 그대로 쓰되 시간만 우리가 민다.
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'

export const URL_BASE = 'http://localhost:4190/'
export const FILM = process.env.FILM ?? 'en' // 영어판이 기본. FILM=ko 는 한국어판
export const SAY = JSON.parse(await readFile('promo/words.json', 'utf8'))[FILM]
export const WORK = `promo/work/${FILM}`

export const serve = async () => {
  const p = spawn('node', ['scripts/serve.mjs'], { env: { ...process.env, PORT: '4190' }, stdio: ['ignore', 'pipe', 'inherit'] })
  await new Promise((ok) => p.stdout.once('data', ok))
  return () => p.kill()
}

const virtualClock = () => {
  let now = 0
  let id = 0
  const frames = new Map()
  const timers = new Map()
  const epoch = Date.now()
  window.requestAnimationFrame = (f) => (frames.set(++id, f), id)
  window.cancelAnimationFrame = (i) => frames.delete(i)
  window.setTimeout = (f, ms = 0, ...a) => (timers.set(++id, { at: now + ms, f, a }), id)
  window.setInterval = (f, ms = 0, ...a) => (timers.set(++id, { at: now + ms, f, a, every: Math.max(ms, 1) }), id)
  window.clearTimeout = window.clearInterval = (i) => timers.delete(i)
  performance.now = () => now
  Date.now = () => epoch + now
  // 녹화할 때마다 같은 그림이 나오게 난수도 고정한다
  let s = 20261224
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  window.__step = (dt) => {
    now += dt
    for (const [i, t] of [...timers]) {
      if (t.at > now) continue
      if (t.every) t.at += t.every
      else timers.delete(i)
      typeof t.f === 'function' && t.f(...t.a)
    }
    const run = [...frames.values()]
    frames.clear()
    for (const f of run) f(now)
    for (const a of document.getAnimations?.() ?? []) {
      if (a.playState === 'running') a.pause()
      const end = a.effect.getComputedTiming().endTime
      const t = (a.currentTime ?? 0) + dt
      if (t >= end) a.finish()
      else a.currentTime = t
    }
  }
}

export const open = async ({ width = 390, height = 844, scale = 3, clock = true, url = URL_BASE } = {}) => {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--autoplay-policy=no-user-gesture-required', '--mute-audio',
      // 미니앱 iframe 이 다른 프로세스로 떨어지면 화면 배율이 어긋난다
      '--disable-site-isolation-trials', '--disable-features=IsolateOrigins,site-per-process,IsolateSandboxedIframes'],
  })
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: true, isMobile: true, locale: SAY.locale, colorScheme: 'light' })
  if (clock) await ctx.addInitScript(virtualClock)
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(`${m.type()}: ${m.text()}`))
  const cdp = await ctx.newCDPSession(page)
  await page.goto(url, { waitUntil: 'load' })

  const rig = {
    browser, page, errors, cdp, time: 0,
    /** ms 만큼 시간을 민다 */
    async step(ms = 1000 / 60) {
      this.time += ms
      await Promise.all(page.frames().map((f) => f.evaluate((dt) => window.__step?.(dt), ms).catch(() => {})))
    },
    async run(ms, each) {
      const n = Math.round(ms / (1000 / 60))
      for (let i = 0; i < n; i++) { await this.step(); await each?.(i) }
    },
    /** 지금 보고 있는 미니앱의 프레임 */
    async app() {
      const h = await page.evaluateHandle(() => window.heavenFeed.floors.get(window.heavenFeed.current)?.frame)
      return h.asElement()?.contentFrame()
    },
    async ready(ms = 15000) {
      const until = Date.now() + ms
      while (Date.now() < until) {
        if (await page.evaluate(() => window.heavenFeed?.floors.get(window.heavenFeed.current)?.ready)) return
        await this.step(); await new Promise((r) => setTimeout(r, 30))
      }
      throw new Error(`미니앱이 준비되지 않음\n${errors.join('\n')}`)
    },
    touch: (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ id, radiusX: 12, radiusY: 12, ...p })) }),
    async tap(x, y, hold = 60) {
      await this.touch('touchStart', [{ x, y }])
      await this.run(hold)
      await this.touch('touchEnd', [])
    },
    async swipe(x, y0, y1, ms = 200) {
      await this.touch('touchStart', [{ x, y: y0 }])
      const n = Math.max(3, Math.round(ms / (1000 / 60)))
      for (let i = 1; i <= n; i++) {
        const k = i / n
        await this.touch('touchMove', [{ x, y: y0 + (y1 - y0) * k * k * (3 - 2 * k) }])
        await this.step()
      }
      await this.touch('touchEnd', [])
    },
    async shot(path, opt = {}) {
      await mkdir(path.replace(/\/[^/]*$/, ''), { recursive: true })
      return page.screenshot({ path, type: /\.png$/.test(path) ? 'png' : 'jpeg', ...(/\.png$/.test(path) ? {} : { quality: 95 }), animations: 'allow', ...opt })
    },
    close: () => browser.close(),
  }
  return rig
}
