// 폰 앱(app/) 안에서 돌 때 껍데기와 주고받는 곳. 웹에서는 아무 일도 하지 않는다.
// 껍데기는 피드 화면의 말만 듣는다. 미니앱(sandbox iframe)은 이 통로를 쓸 수 없다.
const host = window.webkit?.messageHandlers?.heaven
const android = /\bMiniAppHeaven\b/.test(navigator.userAgent)
let port = null
let queue = []

export const native = host ? (m) => host.postMessage(m)
  : android ? (m) => (port ? port.postMessage(JSON.stringify(m)) : queue.push(m))
  : null

/** 앱 안의 주소는 남이 열 수 없으므로 공유할 때는 스토어 주소를 보낸다. */
export const STORE = host ? 'https://apps.apple.com/app/id6854257884'
  : android ? 'https://play.google.com/store/apps/details?id=com.minglelabs.miniappheaven'
  : null

/** 폰 앱이 새 미니앱을 받아 오는 곳. */
export const WEB = 'https://heaven.minglelabs.app/'

let now = ['#ffcf9f', '#3b1407']
/** 폰 위쪽 상태 표시줄을 지금 화면의 색에 맞춘다. 앞서 쓰던 색을 돌려준다. */
export const bar = (color, ink) => {
  const before = now
  now = [color, ink]
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16))
  native?.({ type: 'bar', color, light: r + g + b > 384 }) // light: 시계 글자를 밝게
  return before
}

if (android) {
  addEventListener('message', (e) => {
    // 껍데기가 보낸 것만 받는다. 미니앱이 보낸 메시지에는 보낸 창(source)이 있다
    if (e.source !== null || e.data !== 'heaven-port' || port) return
    port = e.ports[0]
    port.onmessage = (m) => {
      if (m.data !== 'back') return
      const close = document.querySelector('.create.open .close')
      close ? close.click() : native({ type: 'exit' })
    }
    for (const m of queue) native(m)
    queue = []
  })
}
