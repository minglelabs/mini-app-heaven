// AdSlop 게임과 피드를 잇는다. 게임 페이지 맨 앞에 sdk/heaven.js → 이 파일 → frame.js 순서로 들어간다.
// AdSlop 의 게임은 부모에게 {adslop: …} 를 보내고 frame.js 의 window.adslop 으로 조종받는다. 여기서는 부모 대신 이 파일이 그 일을 한다.
(() => {
  // 자산은 출처가 없는 틀 안에서 불린다. 그림을 WebGL 로 올리려면 CORS 로 받아야 한다
  const Native = window.Image
  window.Image = class extends Native {
    constructor(...a) { super(...a); this.crossOrigin = 'anonymous' }
  }
  // 진동은 피드가 대신 울린다
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p) => heaven.buzz([p].flat()[0]) })
  // 옆 층에서 미리 켜질 때 피드의 키보드를 빼앗지 않는다
  window.focus = () => {}

  // 화면 밖의 틀에는 브라우저가 그릴 차례를 주지 않는다. 처음 보이기 전까지는 타이머로 그려서 미리 준비한다
  let shown = parent === window
  const raf = window.requestAnimationFrame.bind(window)
  const caf = window.cancelAnimationFrame.bind(window)
  const early = new Map()
  window.requestAnimationFrame = (cb) => {
    if (shown) return raf(cb)
    let id = 0
    const run = () => {
      const t = early.get(id)
      if (t === undefined) return
      early.delete(id)
      caf(id)
      clearTimer(t)
      cb(now())
    }
    id = raf(run)
    early.set(id, timer(run, 40))
    return id
  }
  window.cancelAnimationFrame = (id) => {
    caf(id)
    clearTimer(early.get(id))
    early.delete(id)
  }
  const timer = window.setTimeout.bind(window)
  const clearTimer = window.clearTimeout.bind(window)
  const now = performance.now.bind(performance)

  heaven.onEnter(() => (shown = true, window.adslop.go()))
  heaven.onLeave(() => window.adslop.pause())
  // 층이 치워지면 그래픽 메모리를 바로 돌려준다
  addEventListener('pagehide', () => window.adslop.drop())

  // 끝 화면의 큰 제목이 화면보다 넓은 언어에서는 글자를 줄인다
  const fit = (h) => {
    if (!h) return
    h.style.fontSize = ''
    const text = document.createRange()
    text.selectNodeContents(h)
    const wide = text.getBoundingClientRect().width / (innerWidth - 28)
    if (wide > 1) h.style.fontSize = `${parseFloat(getComputedStyle(h).fontSize) / wide}px`
  }

  let ready = false
  window.adslopSays = (m) => {
    if (m.adslop === 'error') console.error('adslop', m.text)
    if (m.adslop === 'end' && m.on) (fit(document.getElementById('endH')), heaven.end())
    if (m.adslop !== 'ready' || ready) return
    ready = true
    if (parent === window) return heaven.ready()
    // 바로 사람이 하는 판으로, 여는 영상 없이 시작한다. 첫 장면을 그려 두고 넘겨 올 때까지 멈춘다
    timer(() => {
      window.adslop.play()
      window.replay()
      timer(() => {
        window.adslop.pause()
        heaven.ready()
      }, 120)
    })
  }
})()
