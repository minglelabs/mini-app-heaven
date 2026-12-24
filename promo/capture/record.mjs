// 홍보 영상에 들어갈 앱 화면을 녹화한다. 앱은 실제 그대로이고, 손가락만 박자에 맞춰 움직인다.
//   node promo/capture/record.mjs            전부 (동시에)
//   node promo/capture/record.mjs gimbap     하나만
//   FILM=ko node promo/capture/record.mjs    한국어 화면으로
// 결과: promo/work/<언어>/clips/<이름>/0001.jpg ...  120BPM 이라 한 박은 15프레임이다.
import { spawn } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { FILM, open, SAY, serve, WORK } from './browser.mjs'

const OUT = process.env.OUT ?? `${WORK}/clips`
const PHONE = { width: 390, height: 844, scale: 2.25 }
const FULL = { width: 405, height: 720, scale: 1080 / 405 }
const TICK = 1000 / 60
const LIFT = { x: 215, y: 60, path: [0, 70, 200, 330] }
const HAND = !process.env.DOTS // 3D 손이 짚는 장면은 화면에 점을 그리지 않는다

const studio = async (name, view = PHONE) => {
  const rig = await open(view)
  await rig.ready()
  await rig.page.evaluate(() => {
    localStorage.setItem('nudged', '1')
    document.getElementById('nudge').hidden = true
    // 손가락 표시: 녹화에만 얹는다
    for (let i = 0; i < 5; i++) {
      const d = Object.assign(document.createElement('div'), { id: `finger${i}` })
      d.style.cssText = 'position:fixed;z-index:99;left:-31px;top:-31px;width:62px;height:62px;border-radius:50%;background:rgba(255,255,255,.62);border:4px solid #fff;box-shadow:0 5px 18px rgba(0,0,0,.34);box-sizing:border-box;opacity:0;pointer-events:none'
      document.body.append(d)
    }
  })
  const fingers = Array.from({ length: 5 }, () => ({ x: 0, y: 0, down: false, show: 0, press: 0 }))
  const dir = `${OUT}/${name}`
  await rm(dir, { recursive: true, force: true })
  await mkdir(dir, { recursive: true })
  let n = 0

  const s = {
    rig, W: view.width, H: view.height,
    async down(x, y, i = 0) {
      Object.assign(fingers[i], { x, y, down: true })
      await rig.touch('touchStart', fingers.map((f, id) => ({ ...f, id })).filter((f) => f.down).map(({ x, y, id }) => ({ x, y, id })))
    },
    async move(x, y, i = 0) {
      Object.assign(fingers[i], { x, y })
      await rig.touch('touchMove', fingers.map((f, id) => ({ ...f, id })).filter((f) => f.down).map(({ x, y, id }) => ({ x, y, id })))
    },
    async up(i = 0) {
      fingers[i].down = false
      await rig.touch('touchEnd', fingers.map((f, id) => ({ ...f, id })).filter((f) => f.down).map(({ x, y, id }) => ({ x, y, id })))
    },
    async tick() {
      await rig.step(TICK)
      for (const f of fingers) {
        f.show += ((f.down ? 1 : 0) - f.show) * (f.down ? 0.6 : 0.2)
        f.press += ((f.down ? 1 : 0) - f.press) * 0.45
      }
    },
    async draw() {
      await rig.page.evaluate((list) => list.forEach((f, i) => {
        const d = document.getElementById(`finger${i}`)
        d.style.opacity = f.show
        d.style.transform = `translate(${f.x}px,${f.y}px) scale(${1.35 - 0.35 * f.press})`
      }), fingers)
    },
    /** 찍지 않고 앞으로 감기 */
    async skip(ms, each) { for (let i = 0; i < Math.round(ms / TICK); i++) { await this.tick(); await each?.() } },
    /** frames 장을 찍는다. act(프레임) 은 그 프레임을 찍기 직전에 불린다. */
    async roll(frames, act, each) {
      for (let i = 0; i < frames; i++) {
        await act?.(n)
        for (let k = 0; k < 2; k++) { await each?.(n); await this.tick() }
        if (!HAND) await this.draw()
        s.log.touch.push(fingers.map((f) => [Math.round(f.x), Math.round(f.y), f.down ? 1 : 0]))
        await rig.shot(`${dir}/${String(++n).padStart(4, '0')}.jpg`)
      }
    },
    async jump(id) {
      await rig.page.evaluate((id) => {
        const f = window.heavenFeed
        const i = f.apps.findIndex((a) => a.id === id)
        if (i === f.current) return
        for (const k of [...f.floors.keys()]) f.unmount(k)
        f.pos = i
        f.vel = 0
        f.settle(i)
      }, id)
      await rig.ready()
      await this.skip(250)
      return rig.app()
    },
    probe: async () => (await rig.app()).evaluate(() => window.probe?.()),
    /** 한 층 내려가 두었다가, 녹화가 시작되면 밀어 올려 들어온다 */
    async stepBack() {
      await rig.page.evaluate(() => window.heavenFeed.settle(window.heavenFeed.current - 1))
      await rig.ready()
      await this.skip(900)
    },
    /** 위로 민다. 장면이 바뀌는 순간에 화면이 가장 빨리 움직이도록, 손은 녹화 두 프레임 전에 닿는다 */
    async lead() {
      await this.down(LIFT.x, this.H - LIFT.y)
      await this.skip(34)
      await this.move(LIFT.x, this.H - LIFT.y - LIFT.path[1])
      await this.skip(34)
    },
    async flick(f) {
      if (f < 2) await this.move(LIFT.x, this.H - LIFT.y - LIFT.path[f + 2])
      if (f === 2) await this.up()
    },
    async done() {
      if (rig.errors.length) console.log(name, '경고', rig.errors.slice(0, 3))
      await writeFile(`${dir}.json`, JSON.stringify({ frames: n, ...s.log }))
      console.log(`${name}: ${n}장`)
      await rig.close()
    },
    log: { touch: [] }, // 프레임마다 손가락 좌표. 3D 손이 이 자리를 그대로 짚는다
  }
  return s
}

// 오리를 몰아 주는 손가락: 아기 오리는 줍고 공은 피한다
const steerDuck = (s, x0, y0) => {
  const st = { x: 0, down: false }
  const steer = async () => {
    const q = await s.probe()
    if (q.done) return
    const near = q.next.sort((a, b) => a.ds - b.ds)
    const prize = near.find((o) => o.kind !== 'ball')
    const ball = near.find((o) => o.kind === 'ball' && o.ds < 17)
    let goal = Math.max(-1.1, Math.min(1.1, prize?.phi ?? 0))
    if (ball && Math.abs(goal - ball.phi) < 1.05) goal = ball.phi + (ball.phi > 0.15 || (ball.phi > -0.15 && goal < ball.phi) ? -1.05 : 1.05)
    if (!st.down) { st.down = true; st.x = 0; return s.down(x0, y0) }
    st.x += Math.max(-10, Math.min(10, ((goal - q.want) / 0.0125) * 0.28))
    if (Math.abs(st.x) > 150) { st.down = false; return s.up() }
    await s.move(x0 + st.x, y0)
  }
  steer.st = st
  return steer
}

const clips = {
  // 부서진 월요일 → 위로 넘기기
  async monday() {
    const s = await studio('monday')
    const done = async () => (await s.probe()).finished
    // 글자 모양에 맞춰, 끝날 때 서 있는 기둥이 없도록 던진다
    for (const [x, y] of FILM === 'ko' ? [[178, 300], [205, 500], [172, 165], [150, 560], [230, 590]] : [[110, 430], [290, 190], [100, 180], [290, 480], [190, 560]]) {
      if (await done()) break
      await s.down(x, y); await s.skip(40); await s.up()
      for (let i = 0; i < 25 && !await done(); i++) await s.skip(40)
    }
    for (let i = 0; i < 90 && !await done(); i++) await s.skip(40)
    await s.skip(560)
    await s.roll(60, async (f) => {
      const k = f - 26
      if (k === 0) await s.down(215, 640)
      if (k > 0 && k <= 6) await s.move(215, 640 - 400 * (k / 6) ** 1.6)
      if (k === 7) await s.up()
    })
    await s.done()
  },

  async gimbap() {
    const s = await studio('gimbap')
    await s.jump('gimbap')
    const chop = async () => { await s.down(262, 590); await s.tick(); await s.up() }
    for (let i = 0; i < 3; i++) {
      while ((await s.probe()).out < 0.94) await s.tick()
      await chop()
      if (i < 2) await s.skip(100)
    }
    await s.skip(Number(process.env.WAIT ?? 20))
    s.log.cuts = []
    // 앞 장면에서 폰이 날아와 도착하므로 넘기는 손짓은 없다
    await s.roll(60, async (f) => {
      if (f && f % 15 === 0) { const q = await s.probe(); s.log.cuts.push((q.out / q.target).toFixed(3)); await s.down(262, 590) }
      if (f > 15 && f % 15 === 3) await s.up()
    })
    await s.done()
  },

  async stairs() {
    const s = await studio('stairs')
    await s.jump('stairs')
    const tapWhenPerfect = async () => {
      while (Math.abs((await s.probe()).off ?? 9) > 0.2) await s.tick()
      await s.down(195, 560); await s.tick(); await s.up()
    }
    for (let i = 0; i < 18; i++) { await tapWhenPerfect(); await s.skip(60) }
    await s.stepBack()
    s.log.hits = []
    let hold = 0
    await s.lead()
    await s.roll(60, async (f) => {
      if (f <= 2) return s.flick(f)
      if (hold && --hold === 0) await s.up()
    }, async (f) => {
      if (f <= 5 || hold) return
      const { off } = await s.probe()
      if (off === null || Math.abs(off) > 0.21) return
      await s.down(262, 590)
      s.log.hits.push(f)
      hold = 5
    })
    await s.done()
  },

  async duck() {
    const s = await studio('duck')
    await s.jump('duck')
    const steer = steerDuck(s, 195, 610)
    const st = steer.st
    if (process.env.SCOUT) { // 어느 2초가 좋은지 찾기: 0.2초마다 가족 수, 부스트(B), 충돌(X)
      let line = ''
      for (let i = 0; i < 130; i++) { await s.skip(200, steer); const q = await s.probe(); line += `${(i / 5 + 0.2).toFixed(1)}:${q.family}${q.boost ? 'B' : ''}${q.stun ? 'X' : ''} ` }
      console.log(line)
      return s.rig.close()
    }
    await s.skip(Number(process.env.AT ?? 17100), steer)
    if (st.down) { await s.up(); st.down = false }
    await s.stepBack()
    await s.lead()
    await s.roll(60, async (f) => {
      if (f <= 2) return s.flick(f)
      if (f <= 5) return
      await steer()
    })
    await s.done()
  },

  async jelly() {
    const s = await studio('jelly')
    await s.jump('jelly')
    await s.skip(400)
    await s.stepBack()
    const at = await (await s.rig.page.evaluateHandle(() => window.heavenFeed.floors.get(window.heavenFeed.current + 1).frame)).asElement().contentFrame().then((f) => f.evaluate(() => window.probe()))
    // [시작, 길이, 처음 젤리, 끝 젤리]: 줄을 따라 하프처럼 쓴다
    const song = [[15, 8, 9, 11], [30, 8, 8, 6], [45, 9, 3, 5]]
    s.log.song = song
    await s.lead()
    await s.roll(60, async (f) => {
      if (f <= 2) return s.flick(f)
      for (const [from, len, a, b] of song) {
        const k = (f - from) / len
        const p = (k) => [at[a].x + (at[b].x - at[a].x) * k, at[a].y + 14]
        if (f === from) await s.down(...p(0))
        if (k > 0 && k <= 1) await s.move(...p(k))
        if (f === from + len + (from === 45 ? 9 : 2)) await s.up()
      }
    })
    await s.done()
  },

  async galaxy() {
    const s = await studio('galaxy')
    await s.jump('galaxy')
    await s.skip(300)
    await s.stepBack()
    await s.lead()
    await s.roll(60, async (f) => {
      if (f <= 2) return s.flick(f)
      const a = -1.2 + (f - 9) * 0.185
      const p = [195 + Math.cos(a) * 98, 372 + Math.sin(a) * 118]
      if (f === 9) await s.down(...p)
      if (f > 9 && f < 45) await s.move(...p)
      if (f === 45) await s.up()
    })
    await s.done()
  },

  // 실제 피드를 그대로, 화면 가득. 한 박에 한 층씩 넘긴다
  async feed() {
    const s = await studio('feed', FULL)
    // 층마다 조금씩 놀아 둔 상태에서 시작한다
    const go = async (i) => { await s.rig.page.evaluate((i) => { window.heavenFeed.keep = 6; window.heavenFeed.settle(i) }, i); await s.rig.ready(); await s.skip(700) }
    await go(3)
    const slide = steerDuck(s, 200, 520)
    await s.skip(Number(process.env.AT ?? 17100) - 500, slide)
    await s.up()
    await go(2)
    for (let i = 0; i < 13; i++) {
      while (Math.abs((await s.probe()).off ?? 9) > 0.2) await s.tick()
      await s.down(200, 480); await s.tick(); await s.up(); await s.skip(i < 12 ? 60 : 327)
    }
    await go(1)
    for (let i = 0; i < 4; i++) {
      for (let q = await s.probe(); q.state !== 'cut' || q.out < q.target * 0.985; q = await s.probe()) await s.tick()
      await s.down(270, 500); await s.tick(); await s.up(); await s.skip(130)
    }
    await s.skip(120)
    await go(0)
    await s.roll(90, async (f) => {
      const k = f % 15
      const floor = Math.floor(f / 15) // 월요일, 김밥, 계단, 오리, 젤리, 은하
      if (floor === 0) {
        if (k === 1) await s.down(205, 330)
        if (k === 3) await s.up()
        return
      }
      if (k === 0) await s.down(200, 690)
      if (k > 0 && k < 4) await s.move(200, 690 - [0, 60, 200, 330][k])
      if (k === 4) await s.up()
      if (floor === 3 && k === 8) await s.down(150, 520)
      if (floor === 3 && k > 8 && k < 14) await s.move(150 + (k - 8) * 9, 520)
      if (floor === 3 && k === 14) await s.up()
      if (floor === 4 && k === 6) await s.down(82, 388)
      if (floor === 4 && k > 6 && k < 14) await s.move(82 + (k - 6) * 34, 388)
      if (floor === 4 && k === 14) await s.up()
      if (floor === 5 && k > 7) {
        const a = -1.2 + (k - 8) * 0.36
        await s[k === 8 ? 'down' : 'move'](200 + Math.cos(a) * 95, 330 + Math.sin(a) * 105)
      }
      if (s.log.tapped === f - 2) await s.up()
    }, async (f) => {
      const floor = Math.floor(f / 15), k = f % 15
      if (k < 6 || k > 12 || s.log[floor] !== undefined || (floor !== 1 && floor !== 2)) return
      const q = await s.probe()
      if (floor === 1 ? q.state !== 'cut' || q.out < q.target * 0.985 : q.off === null || Math.abs(q.off) > 0.21) return
      s.log[floor] = s.log.tapped = f
      await s.down(270, 500)
    })
    await s.done()
  },

  // 크리에이터: 파일 고르기 → 이름과 버튼 → 올리기 → 새 층에서 바로 플레이
  async create() {
    const s = await studio('create')
    await s.skip(300)
    const { page } = s.rig
    const mid = async (q) => { const b = await page.locator(q).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] }
    await s.down(...await mid('#up')); await s.skip(60); await s.up(); await s.skip(700)
    const pub = await mid('.publish')
    const [label, link] = SAY.form
    const pick = await mid('.drop')
    const type = (sel, text, n) => page.evaluate(([q, t]) => { document.querySelector(q).value = t }, [sel, text.slice(0, n)])
    await s.roll(150, async (f) => {
      if (f === 26) await s.down(...pick)
      if (f === 29) await s.up()
      if (f === 30) { await page.addInitScript(() => { if (window !== top) Math.random = () => 0 }); await page.setInputFiles('input[type=file]', 'examples/reaction/index.html'); await new Promise((ok) => setTimeout(ok, 500)) }
      // 열두 프레임에 버튼 이름, 열일곱 프레임에 주소
      if (f >= 42 && f <= 54) await type('input[name=label]', label, Math.ceil(((f - 41) / 13) * label.length))
      if (f >= 50 && f <= 66) await type('input[name=url]', link, Math.ceil(((f - 49) / 17) * link.length))
      if (f === 74) await s.down(...pub)
      if (f === 77) { await s.up(); await new Promise((ok) => setTimeout(ok, 300)) }
      if (f > 90) {
        const app = await s.rig.app()
        const go = await app?.evaluate(() => document.querySelector('button')?.className === 'go').catch(() => false)
        if (go && !s.log.go) { s.log.go = f }
        if (s.log.go && f === s.log.go + 6) await s.down(195, 470)
        if (s.log.go && f === s.log.go + 10) await s.up()
      }
    })
    await s.done()
  },

  // 광고: 김밥 한 판이 끝나고 버튼을 누른다
  async ad() {
    const s = await studio('ad')
    await s.jump('gimbap')
    for (let i = 0; i < 10; i++) {
      while ((await s.probe()).out < 0.94) await s.tick()
      if (i === 9) break
      await s.down(262, 590); await s.tick(); await s.up(); await s.skip(130)
    }
    const b = await s.rig.page.evaluate(() => {
      const r = window.heavenFeed.floors.get(window.heavenFeed.current).el.querySelector('.cta').getBoundingClientRect()
      return [r.x + r.width / 2, r.y + r.height / 2]
    })
    await s.rig.page.evaluate(() => { window.open = () => null })
    await s.roll(90, async (f) => {
      if (f === 0) await s.down(262, 590)
      if (f === 3) await s.up()
      if (f === 60) await s.down(...b)
      if (f === 65) await s.up()
    })
    await s.done()
  },
}

// 앱 화면에서 게임을 뺀 셸만. 투명한 그림이라 3D 장면 위에 얹을 수 있다
clips.tower = async () => { // 막 켠 월요일
  const s = await studio('tower')
  await s.skip(1500)
  await s.roll(1)
  await s.done()
}
clips.smash = async () => { // 공이 막 뚫고 나오는 순간. README 그림에 쓴다
  const s = await studio('smash')
  await s.skip(1200)
  await s.down(200, 310); await s.skip(50); await s.up()
  await s.skip(Number(process.env.AT ?? 1000))
  await s.roll(1)
  await s.done()
}
clips.chrome = async () => {
  const s = await studio('chrome')
  await s.rig.page.addStyleTag({ content: 'html, body, body *:not(button):not(a) { background: transparent !important } iframe { visibility: hidden !important }' })
  await s.skip(100)
  await s.rig.page.screenshot({ path: `${OUT}/chrome/0001.png`, omitBackground: true })
  await s.rig.close()
}

const [only] = process.argv.slice(2)
if (only) await clips[only]()
else {
  const stop = await serve()
  await Promise.all(Object.keys(clips).map((name) => new Promise((ok) => {
    spawn('node', [import.meta.filename, name], { stdio: 'inherit' }).on('exit', ok)
  })))
  stop()
}
