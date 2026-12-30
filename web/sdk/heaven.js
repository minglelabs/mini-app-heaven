// 미니앱이 불러오는 유일한 파일.
//
//   <script src="/sdk/heaven.js" data-touch="tap"></script>
//
// data-touch 는 이 앱이 어떤 손짓을 쓰는지 알려준다. 나머지 손짓은 피드를 넘기는 데 쓰인다.
//   tap  두드리기만 쓴다. 위아래로 밀면 피드가 넘어간다. (기본값)
//   x    좌우로 밀기를 쓴다. 위아래로 밀면 피드가 넘어간다.
//   all  모든 방향을 쓴다. 피드는 화면 아래 정보 칸을 밀어 넘긴다.
(() => {
  const touch = document.currentScript?.dataset.touch ?? 'tap'
  const inFeed = parent !== window
  const post = (type, data) => inFeed && parent.postMessage({ heaven: 1, type, ...data }, '*')

  // ── 언어: 피드가 이 틀의 이름에 적어 준다. 혼자 열렸을 때는 기기의 언어를 쓴다 ──
  const tidy = (tag) => /^zh/i.test(tag) ? (/hant|tw|hk|mo/i.test(tag) ? 'zh-Hant' : 'zh-Hans') : tag.split('-')[0].toLowerCase()
  const [, told, notch] = /^heaven:([\w-]+)(?::(\d+))?/.exec(window.name) ?? []
  const lang = told ?? tidy(navigator.language)
  let words = ''

  const base = new URL('..', document.currentScript?.src ?? location.href)
  const fonts = ['fonts.css', ...(/^(zh|vi)/.test(lang) ? [`fonts.${lang.slice(0, 2)}.css`] : [])]
  document.head.insertAdjacentHTML('afterbegin', `
    <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">
    ${fonts.map((f) => `<link rel="stylesheet" href="${base}vendor/${f}">`).join('')}
    <style>
      :root { --top: ${68 + Number(notch ?? 0)}px } /* 피드의 위쪽 단추 줄과 폰의 노치 아래 */
      html, body { margin: 0; height: 100%; overflow: hidden; overscroll-behavior: none; touch-action: none;
        -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent;
        font-family: Pretendard, 'Apple SD Gothic Neo', system-ui, sans-serif }
      input, textarea { -webkit-user-select: text; user-select: text }
      canvas { display: block }
    </style>`)

  // ── 글꼴: 이 앱에 나올 글자를 미리 받아 둔다. 처음 나오는 글자가 다른 글꼴로 깜빡이지 않는다 ──
  addEventListener('load', async () => { // 글꼴 목록(fonts.css)까지 받아진 뒤여야 한다
    const files = [...document.scripts].filter((s) => s.src && !/\/(sdk|vendor)\//.test(s.src)).map((s) => fetch(s.src).then((r) => r.text()).catch(() => ''))
    const text = [document.documentElement.outerHTML, ...await Promise.all(files)].join('\n')
    if (!text.includes('Heaven')) return
    // heaven.text() 로 고른 말이 있으면 그 언어 것만, 없으면 코드에 적힌 글자를 전부
    const shown = words ? words + document.body.textContent : text.replace(/\/\*[^]*?\*\/|<!--[^]*?-->|(^|\s)\/\/.*$/gm, '')
    document.fonts.load('40px Heaven', [...new Set(shown)].join('')).catch(() => {})
  })

  // ── 보일 때만 돈다 ─────────────────────────────────────────────
  const loops = []
  const handlers = { enter: [], leave: [] }
  let active = false
  let raf = 0
  let last = 0
  let time = 0

  const step = (dt) => {
    time += dt
    for (const f of loops) f(dt, time)
  }
  // ── 화질: 폰이 버거워하면 한 단계씩 낮춘다. 0(가장 곱게) … 3(가장 가볍게) ──
  let quality = matchMedia('(pointer: coarse)').matches ? 1 : 0
  const lighter = []
  let pace = []
  let before = 0
  let settled = false
  let touched = !inFeed
  const setQuality = (q) => {
    quality = q
    for (const f of lighter) f(q)
  }
  const watch = (ms) => {
    if (settled || !lighter.length || ms > 250) return
    if (pace.push(ms) < 36) return
    const avg = pace.slice(12).reduce((a, b) => a + b) / (pace.length - 12) // 바꾼 직후의 버벅임은 뺀다
    pace = []
    if (!touched && avg < 36) return // 사파리는 손가락이 닿기 전까지 안쪽 틀을 30장으로 묶는다. 느린 게 아니다
    if (before && avg > 30 && avg < 36 && avg > before * 0.93) { // 낮춰도 그대로면 폰이 30장으로 묶어 둔 것이다(저전력 모드)
      settled = true
      return setQuality(quality - 1)
    }
    if (avg < 21 || quality >= 3) return
    before = avg
    setQuality(quality + 1)
  }
  const tick = (now) => {
    raf = requestAnimationFrame(tick)
    watch(now - last)
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    if (dt > 0) step(dt)
  }
  const enter = () => {
    if (active) return
    active = true
    pace = []
    last = performance.now()
    raf = requestAnimationFrame(tick)
    ctx?.resume()
    handlers.enter.forEach((f) => f())
  }
  const leave = () => {
    if (!active) return
    active = false
    cancelAnimationFrame(raf)
    ctx?.suspend()
    handlers.leave.forEach((f) => f())
  }

  // ── 손짓: 앱이 쓰지 않는 방향은 피드로 넘긴다 ─────────────────
  let pointers = null
  const live = new Map()
  let swipe = null

  addEventListener('pointerdown', (e) => {
    unlockAudio()
    touched ||= e.isTrusted
    if (e.target.closest?.('input, textarea, button, a')) return
    if (touch !== 'all' && live.size === 0) swipe = { id: e.pointerId, x: e.screenX, y: e.screenY, mode: null }
    live.set(e.pointerId, { x: e.clientX, y: e.clientY })
    pointers?.down?.(e.clientX, e.clientY, e.pointerId)
  }, true)

  addEventListener('pointermove', (e) => {
    const p = live.get(e.pointerId)
    if (!p) return
    if (swipe?.id === e.pointerId) {
      if (swipe.mode === 'feed') return post('drag', { y: e.screenY })
      if (!swipe.mode) {
        const dx = Math.abs(e.screenX - swipe.x)
        const dy = Math.abs(e.screenY - swipe.y)
        if (Math.hypot(dx, dy) > 9) {
          swipe.mode = dy > dx * 1.15 ? 'feed' : 'app'
          if (swipe.mode === 'feed') {
            p.gone = true
            pointers?.up?.(e.clientX, e.clientY, e.pointerId, true)
            post('dragstart', { y: swipe.y })
            return post('drag', { y: e.screenY })
          }
        }
      }
    }
    pointers?.move?.(e.clientX, e.clientY, e.pointerId, e.clientX - p.x, e.clientY - p.y)
    p.x = e.clientX
    p.y = e.clientY
  }, true)

  const lift = (e) => {
    const p = live.get(e.pointerId)
    if (!p) return
    live.delete(e.pointerId)
    if (swipe?.id === e.pointerId) {
      if (swipe.mode === 'feed') post('dragend')
      swipe = null
    }
    if (!p.gone) pointers?.up?.(e.clientX, e.clientY, e.pointerId, e.type === 'pointercancel')
  }
  addEventListener('pointerup', lift, true)
  addEventListener('pointercancel', lift, true)
  addEventListener('contextmenu', (e) => e.preventDefault())
  addEventListener('wheel', (e) => post('wheel', { dy: e.deltaY }), { passive: true })
  addEventListener('keydown', (e) => {
    if (/^(Arrow|Page)(Up|Down)$/.test(e.key) && !e.target.closest?.('input, textarea')) post('key', { key: e.key })
  })

  // ── 소리: 파일 없이 짧은 효과음을 만든다 ───────────────────────
  let ctx = null
  let out = null
  let wet = null
  const unlockAudio = () => {
    if (!ctx) {
      ctx = new AudioContext()
      out = ctx.createDynamicsCompressor()
      const master = ctx.createGain()
      master.gain.value = 0.7
      out.connect(master).connect(ctx.destination)
      const len = ctx.sampleRate * 1.6
      const ir = ctx.createBuffer(2, len, ctx.sampleRate)
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c)
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2
      }
      wet = ctx.createConvolver()
      wet.buffer = ir
      const wetGain = ctx.createGain()
      wetGain.gain.value = 0.35
      wet.connect(wetGain).connect(out)
    }
    if (ctx.state === 'suspended') ctx.resume()
  }
  const env = (node, { gain = 0.3, attack = 0.004, decay = 0.25, delay = 0, echo = 0 }) => {
    const t = ctx.currentTime + delay
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
    node.connect(g)
    g.connect(out)
    if (echo) {
      const s = ctx.createGain()
      s.gain.value = echo
      g.connect(s).connect(wet)
    }
    node.start(t)
    node.stop(t + attack + decay + 0.05)
  }
  const tone = (f, o = {}) => {
    if (!ctx) return
    const n = ctx.createOscillator()
    n.type = o.type ?? 'sine'
    const t = ctx.currentTime + (o.delay ?? 0)
    n.frequency.setValueAtTime(f, t)
    if (o.to) n.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide ?? o.decay ?? 0.25))
    env(n, o)
  }
  const noise = (o = {}) => {
    if (!ctx) return
    const n = ctx.createBufferSource()
    const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    n.buffer = b
    const f = ctx.createBiquadFilter()
    f.type = o.filter ?? 'bandpass'
    f.frequency.value = o.freq ?? 1200
    f.Q.value = o.q ?? 0.8
    const start = n.start.bind(n)
    n.connect(f)
    f.start = start
    f.stop = n.stop.bind(n)
    env(f, o)
  }

  // ── 피드와 주고받기 ───────────────────────────────────────────
  const waiting = new Map()
  let asked = 0
  addEventListener('message', (e) => {
    if (e.source !== parent || !e.data?.heaven) return
    if (e.data.notch !== undefined) document.documentElement.style.setProperty('--top', `${68 + e.data.notch}px`)
    if (e.data.type === 'enter') enter()
    if (e.data.type === 'leave') leave()
    if (e.data.type === 'loaded') {
      waiting.get(e.data.ask)?.(e.data.value)
      waiting.delete(e.data.ask)
    }
  })

  window.heaven = {
    /** 보는 사람의 언어. 'en', 'ko', 'ja', 'zh-Hans', 'zh-Hant', 'es' … */
    lang,
    /** 언어별로 적은 말에서 보는 사람 것을 고른다. 빠진 말은 영어로 채운다. text({ en: { hi: 'Hi' }, ko: { hi: '안녕' } }).hi */
    text(all) {
      const has = [lang, 'en', ...Object.keys(all)].find((l) => all[l])
      document.documentElement.lang = has
      document.documentElement.dir = /^(ar|he|fa|ur)/.test(has) ? 'rtl' : 'ltr'
      const t = { ...all.en, ...all[has] }
      words += Object.values(t).join('')
      return t
    },
    /** 화면에 보이는 동안 매 프레임 불린다. fn(지난 초, 누적 초) */
    loop: (fn) => loops.push(fn),
    /** 첫 화면을 다 그렸다고 알린다. 이때부터 피드에 나타난다. */
    ready() {
      step(0)
      post('ready')
      if (!inFeed) enter()
    },
    onEnter: (fn) => handlers.enter.push(fn),
    onLeave: (fn) => handlers.leave.push(fn),
    /** 손가락. { down(x, y, id), move(x, y, id, dx, dy), up(x, y, id, 취소됨) } */
    pointer: (h) => (pointers = h),
    /** 한 판이 끝났다. 피드가 이 앱의 버튼을 눈에 띄게 한다. */
    end: (result = {}) => post('end', { result }),
    /** 이 앱에 걸어 둔 링크를 연다. 손가락이 닿은 직후에만 동작한다. */
    openLink: () => post('link'),
    buzz: (ms = 10) => post('buzz', { ms }),
    /** 이 기기에 값을 남긴다. 다른 미니앱과는 섞이지 않는다. */
    save: (key, value) => post('save', { key, value }),
    load: (key) => inFeed
      ? new Promise((ok) => { waiting.set(++asked, ok); post('load', { key, ask: asked }) })
      : Promise.resolve(undefined),
    tone,
    noise,
    get audio() { return ctx && { ctx, out, wet } },
    get active() { return active },
    /** 폰에 맞는 화질. fn(0 … 3) 을 지금 한 번, 그리고 버거워서 낮출 때마다 부른다. */
    onQuality(fn) {
      lighter.push(fn)
      fn(quality)
    },
  }
})()
