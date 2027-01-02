// 위로 넘기는 피드. 층(floor) 하나에 미니앱 하나가 산다. 층 사이에는 구름이 있다.
import { icon } from './icons.js'
import { lang, local, t } from './i18n.js'
import { countUp, getStats, isLiked, loadSave, removeMyApp, saveSave, toggleLike } from './store.js'
import { native, STORE } from './native.js'

const GAP = 132

export class Feed {
  constructor(root, apps, { onFloor, onEnd }) {
    this.root = root
    this.apps = apps
    this.onFloor = onFloor
    this.onEnd = onEnd
    this.floors = new Map()
    this.pos = 0
    this.vel = 0
    this.target = 0
    this.current = -1
    this.keep = 1 // 앞뒤로 몇 층까지 살려 둘지
    this.drag = null
    this.wheelLock = 0
    this.shownAt = 0

    addEventListener('message', (e) => this.onMessage(e))
    // 아이폰 웹뷰는 바깥 화면이 손가락을 듣고 있어야 안쪽 틀(미니앱)에도 손가락을 전해 준다. 지우면 게임이 눌리지 않는다
    addEventListener('pointerdown', () => {})
    addEventListener('resize', () => (this.place(), this.fitAll()))
    document.fonts.addEventListener('loadingdone', () => this.fitAll())
    addEventListener('keydown', (e) => !e.target.closest('input, textarea') && this.onKey(e.key))
    root.addEventListener('wheel', (e) => this.onWheel(e.deltaY), { passive: true })
    document.addEventListener('visibilitychange', () => this.tell(this.current, document.hidden ? 'leave' : 'enter'))
    this.settle(0)
  }

  get height() { return this.root.clientHeight }

  appAt(i) { return this.apps[((i % this.apps.length) + this.apps.length) % this.apps.length] }

  // ── 층 만들기와 치우기 ─────────────────────────────────────────
  mount(i) {
    if (i < 0 || this.floors.has(i)) return
    const app = this.appAt(i)
    const el = document.createElement('section')
    el.className = app.mine ? 'floor mine' : 'floor'
    el.classList.toggle('below', !!app.below)
    el.style.setProperty('--c', app.color)
    el.style.setProperty('--ink', app.ink ?? '#1b1713')
    el.innerHTML = `
      ${clouds(i)}
      <div class="stage"></div>
      <footer class="dock">
        <div class="who">
          <h2></h2>
          <p></p>
        </div>
        <button class="cta" hidden><span></span>${icon.arrow}</button>
        <button class="act like" aria-label="${t('like')}">${icon.heart}</button>
        ${app.mine
          ? `<button class="act trash" aria-label="${t('remove')}">${icon.trash}</button>`
          : `<button class="act share" aria-label="${t('share')}">${icon.share}</button>`}
      </footer>`
    el.querySelector('h2').textContent = local(app.title)
    el.querySelector('p').textContent = t('house')

    const cta = el.querySelector('.cta')
    if (app.link) {
      cta.hidden = false
      cta.querySelector('span').textContent = local(app.link.label)
      cta.onclick = () => this.openLink(this.current)
    }
    const like = el.querySelector('.like')
    like.classList.toggle('on', isLiked(app.id))
    like.onclick = () => like.classList.toggle('on', toggleLike(app.id))
    el.querySelector('.share')?.addEventListener('click', () => share(app))
    // 실수로 지우지 않게 두 번 눌러야 지운다. 첫 번째에는 버튼이 빨개진다
    const trash = el.querySelector('.trash')
    trash?.addEventListener('click', () => {
      if (trash.classList.contains('sure')) return this.remove(app)
      trash.classList.add('sure')
      setTimeout(() => trash.classList.remove('sure'), 3000)
    })

    const frame = document.createElement('iframe')
    // allow-same-origin 을 주지 않는다. 미니앱은 피드의 저장소와 화면에 손댈 수 없다.
    frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox')
    frame.setAttribute('allow', 'autoplay; accelerometer; gyroscope')
    frame.title = local(app.title)
    frame.name = `heaven:${lang}:${notch()}` // 미니앱은 이 이름을 읽어 보는 사람의 언어와 노치 높이를 안다
    if (app.html) frame.srcdoc = withSdk(app.html)
    else frame.src = app.src ?? `apps/${app.id}/`
    el.querySelector('.stage').append(frame)

    this.dockSwipe(el.querySelector('.dock'))
    this.root.append(el)
    this.floors.set(i, { el, frame, app, ready: false })
    this.refreshMine(i)
    fit(el.querySelector('h2'))
  }

  fitAll() {
    for (const { el } of this.floors.values()) fit(el.querySelector('h2'))
  }

  unmount(i) {
    this.floors.get(i)?.el.remove()
    this.floors.delete(i)
  }

  /** 언어가 바뀌면 떠 있는 층을 새로 만든다. */
  rebuild() {
    const all = [...this.floors.keys()]
    for (const i of all) this.unmount(i)
    for (const i of all) this.mount(i)
    this.place()
  }

  /** 내가 올린 앱에는 실제로 센 숫자를 보여준다. */
  refreshMine(i) {
    const f = this.floors.get(i)
    if (!f?.app.mine) return
    const s = getStats(f.app.id)
    f.el.querySelector('p').textContent = t('counts', { play: s.play ?? 0, link: s.link ?? 0 }).replace(/ (?=\d)/g, '\u00a0') // 말과 숫자가 떨어지지 않게
  }

  // ── 움직이기 ───────────────────────────────────────────────────
  place() {
    const h = this.height + GAP
    // 멈춰 있을 때 구름은 층 사이에 숨고, 넘기는 동안만 부풀어 위아래 층을 덮는다
    const puff = Math.min(1, Math.abs(this.pos - Math.round(this.pos)) * 9)
    for (const [i, f] of this.floors) {
      f.el.style.transform = `translate3d(0, ${(i - this.pos) * h}px, 0)`
      f.el.firstElementChild.style.transform = `scaleY(${0.5 + 0.5 * puff})`
    }
    this.onFloor?.(Math.max(0, Math.round(this.pos)), this.appAt(Math.max(0, Math.round(this.pos))))
  }

  settle(i) {
    this.target = Math.max(0, i)
    if (this.target !== this.current) {
      this.tell(this.current, 'leave')
      this.current = this.target
      this.shownAt = performance.now()
      for (let k = this.current - this.keep; k <= this.current + this.keep; k++) this.mount(k)
      this.tell(this.current, 'enter')
      countUp(this.appAt(this.current).id, 'play')
      this.refreshMine(this.current)
    }
    if (!this.moving) {
      this.moving = true
      this.last = performance.now()
      requestAnimationFrame((t) => this.spring(t))
    }
  }

  spring(now) {
    if (this.drag) return (this.moving = false)
    const dt = Math.min((now - this.last) / 1000, 0.032)
    this.last = now
    // 살짝 튕기고 멈추는 스프링
    const sub = 4
    for (let k = 0; k < sub; k++) {
      const a = (this.target - this.pos) * 210 - this.vel * 25
      this.vel += (a * dt) / sub
      this.pos += (this.vel * dt) / sub
    }
    if (Math.abs(this.target - this.pos) < 0.0004 && Math.abs(this.vel) < 0.004) {
      this.pos = this.target
      this.vel = 0
      this.moving = false
      this.place()
      for (const i of [...this.floors.keys()]) if (Math.abs(i - this.current) > this.keep) this.unmount(i)
      return
    }
    this.place()
    requestAnimationFrame((t) => this.spring(t))
  }

  dragStart(y) {
    this.drag = { y, from: this.pos, trail: [[performance.now(), y]] }
  }

  dragMove(y) {
    if (!this.drag) return
    const h = this.height + GAP
    const raw = this.drag.from + (this.drag.y - y) / h
    this.pos = raw < 0 ? raw * 0.3 : raw // 1층 아래로는 뻑뻑하게
    this.drag.trail.push([performance.now(), y])
    if (this.drag.trail.length > 6) this.drag.trail.shift()
    this.place()
  }

  dragEnd() {
    if (!this.drag) return
    const { trail, from } = this.drag
    const [t0, y0] = trail[0]
    const [t1, y1] = trail.at(-1)
    const speed = t1 > t0 ? (y0 - y1) / (t1 - t0) : 0 // px/ms, 위로 밀면 양수
    const moved = this.pos - from
    this.drag = null
    this.vel = (speed * 1000) / (this.height + GAP)
    const go = speed > 0.3 || moved > 0.22 ? 1 : speed < -0.3 || moved < -0.22 ? -1 : 0
    this.settle(Math.round(from) + go)
  }

  dockSwipe(dock) {
    let id = null
    let startY = 0
    let moving = false
    dock.addEventListener('pointerdown', (e) => {
      id = e.pointerId
      startY = e.screenY
      moving = false
    })
    dock.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return
      if (!moving && Math.abs(e.screenY - startY) > 8) {
        moving = true
        dock.setPointerCapture(id)
        this.dragStart(startY)
      }
      if (moving) this.dragMove(e.screenY)
    })
    const up = (e) => {
      if (e.pointerId !== id) return
      id = null
      if (moving) this.dragEnd()
    }
    dock.addEventListener('pointerup', up)
    dock.addEventListener('pointercancel', up)
    // 밀다가 버튼 위에서 떼도 눌리지 않게
    dock.addEventListener('click', (e) => moving && (e.stopPropagation(), e.preventDefault()), true)
  }

  onKey(key) {
    if (key === 'ArrowUp' || key === 'PageUp') this.settle(this.current - 1)
    if (key === 'ArrowDown' || key === 'PageDown') this.settle(this.current + 1)
  }

  onWheel(dy) {
    const now = performance.now()
    if (now < this.wheelLock || Math.abs(dy) < 12) return
    this.wheelLock = now + 620
    this.settle(this.current + Math.sign(dy))
  }

  // ── 미니앱과 주고받기 ─────────────────────────────────────────
  tell(i, type, data) {
    const f = this.floors.get(i)
    if (f?.ready || type === 'loaded') f?.frame.contentWindow?.postMessage({ heaven: 1, type, ...data }, '*')
  }

  onMessage(e) {
    if (!e.data?.heaven) return
    const hit = [...this.floors].find(([, f]) => f.frame.contentWindow === e.source)
    if (!hit) return
    const [i, f] = hit
    const m = e.data
    if (m.type === 'ready') {
      f.ready = true
      this.tell(i, 'notch', { notch: notch() }) // 앱이 막 켜졌을 때는 노치 높이를 아직 몰랐을 수 있다
      f.el.classList.add('ready')
      if (i === this.current && !document.hidden) this.tell(i, 'enter')
      return
    }
    if (m.type === 'load') return this.tell(i, 'loaded', { ask: m.ask, value: loadSave(f.app.id, m.key) })
    if (i !== this.current) return // 보이지 않는 앱은 피드를 움직일 수 없다
    if (m.type === 'dragstart') this.dragStart(m.y)
    if (m.type === 'drag') this.dragMove(m.y)
    if (m.type === 'dragend') this.dragEnd()
    if (m.type === 'wheel') this.onWheel(m.dy)
    if (m.type === 'key') this.onKey(m.key)
    if (m.type === 'buzz') buzz(Math.min(Number(m.ms) || 0, 60))
    if (m.type === 'save') saveSave(f.app.id, m.key, m.value)
    if (m.type === 'link') this.openLink(i)
    if (m.type === 'end') {
      countUp(f.app.id, 'finish')
      f.el.classList.add('ended')
      this.onEnd?.()
    }
  }

  openLink(i) {
    const f = this.floors.get(i)
    const url = safeUrl(local(f?.app.link?.url))
    if (!url) return
    countUp(f.app.id, 'link')
    this.refreshMine(i)
    window.open(url, '_blank', 'noopener')
  }

  /** 내가 올린 앱을 지운다. 그 자리에는 다음 앱이 온다. */
  async remove(app) {
    await removeMyApp(app.id)
    this.apps.splice(this.apps.indexOf(app), 1)
    const at = this.current
    // 다음 층은 이미 준비돼 있다. 버리지 않고 한 칸씩 당겨 와서 바로 논다
    const old = [...this.floors]
    this.unmount(at)
    this.floors.clear()
    for (const [i, f] of old) {
      if (i === at) continue
      const k = i > at ? i - 1 : i
      if (this.appAt(k) === f.app) this.floors.set(k, f)
      else f.el.remove()
    }
    this.current = -1
    this.settle(at)
    this.place()
  }

  /** 새 목록으로 갈아 끼운다. 이미 떠 있는 층까지는 그대로 두어 놀던 것이 끊기지 않는다. */
  refresh(list) {
    const top = Math.max(...this.floors.keys()) + 1
    if (top > this.apps.length) return // 한 바퀴를 넘게 돌았으면 다음에 켤 때 바뀐다
    const kept = this.apps.slice(0, top)
    this.apps = [...kept, ...list.filter((app) => !kept.some((k) => k.id === app.id))]
  }

  /** 새 미니앱을 바로 다음 층에 끼워 넣고 그 층으로 올라간다. */
  insertNext(app) {
    const at = (this.current % this.apps.length) + 1
    const base = this.current - (this.current % this.apps.length)
    this.apps.splice(at, 0, app)
    for (const i of [...this.floors.keys()]) if (i !== this.current) this.unmount(i)
    if (base) { // 여러 바퀴 돌았으면 첫 바퀴 번호로 맞춘다
      const f = this.floors.get(this.current)
      this.floors.delete(this.current)
      this.current = this.target = this.pos = at - 1
      this.floors.set(this.current, f)
    }
    this.settle(this.current + 1)
  }
}

/** 제목이 버튼에 밀려 잘리면 글자를 줄여 끝까지 보여준다. 좁은 폰과 낱말이 긴 언어를 위한 것이다. */
const fit = (h) => {
  const cut = () => h.scrollWidth > h.clientWidth || h.scrollHeight > h.clientHeight + 5
  h.style.cssText = ''
  for (let px = 22; px > 13 && cut(); px--) h.style.fontSize = `${px}px`
  if (cut()) h.style.cssText += '; overflow-wrap: anywhere; margin-block: 0; padding-block: 0'
}

export const safeUrl = (s) => {
  try {
    const u = new URL(s)
    // 크롬은 'bad url' 같은 말도 주소로 받아 주므로 점이 있는 진짜 이름인지까지 본다
    return /^https?:$/.test(u.protocol) && /^[^%]+\.[^%]+$/.test(u.hostname) ? u.href : null
  } catch {
    return null
  }
}

/** 크리에이터가 SDK 를 넣지 않았어도 피드가 넘어가게 앞에 붙여 준다. */
export const withSdk = (html) => {
  if (/sdk\/heaven\.js/.test(html)) return html.replace(/(["'])[^"']*sdk\/heaven\.js/, `$1${new URL('sdk/heaven.js', location.href)}`)
  const tag = `<script src="${new URL('sdk/heaven.js', location.href)}"></script><script>addEventListener('load', () => heaven.ready())</script>`
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + tag) : tag + html
}

/** 노치나 상태 표시줄이 가리는 높이(px). */
const notch = () => Math.round(parseFloat(getComputedStyle(document.getElementById('bar')).paddingTop) - 16)

const buzz = (ms) => native ? native({ type: 'buzz', ms }) : navigator.vibrate?.(ms)

const share = async (app) => {
  const data = { title: `${local(app.title)} · ${t('brand')}`, url: STORE ?? location.href }
  if (native) return native({ type: 'share', text: `${data.title}\n${data.url}` })
  if (navigator.share) await navigator.share(data).catch(() => {})
  else await navigator.clipboard?.writeText(data.url)
}

// 층 사이 구름. 위아래 가장자리에 동그라미를 겹쳐 뭉게뭉게하게 만든다.
const clouds = (seed) => {
  let n = seed * 9301 + 49297
  const rnd = () => ((n = (n * 9301 + 49297) % 233280) / 233280)
  const row = (y, r, fill) => Array.from({ length: 9 }, (_, k) =>
    `<circle cx="${k * 56 - 20 + rnd() * 18}" cy="${y + (rnd() - 0.5) * 16}" r="${r + rnd() * 16}" fill="${fill}"/>`).join('')
  return `<svg class="clouds" viewBox="0 0 430 260" preserveAspectRatio="none" aria-hidden="true">
    ${row(66, 38, '#cfeaff')}${row(196, 38, '#cfeaff')}
    <rect y="66" width="430" height="130" fill="#fff"/>
    ${row(84, 32, '#fff')}${row(178, 32, '#fff')}
  </svg>`
}
