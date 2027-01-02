// 연결된 안드로이드에서 모든 층을 진짜 터치로 놀아 본다 (디버그 빌드): node app/store/phone-android.mjs <첫 층> <끝 층> <그림 폴더>
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const [from, to, out] = process.argv.slice(2)
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1e8 })
const sh = (c) => adb('shell', c).toString().trim()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const pkg = 'com.minglelabs.miniappheaven'
sh(`am force-stop ${pkg}; am start -n ${pkg}/.Main`)
await wait(4000)
adb('forward', 'tcp:9487', `localabstract:webview_devtools_remote_${sh(`pidof ${pkg}`)}`)
const page = (await (await fetch('http://localhost:9487/json')).json()).find((t) => t.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0
const asks = new Map()
const errs = []
let at = 0
const send = (method, params = {}, sessionId) => new Promise((r) => { asks.set(++id, r); ws.send(JSON.stringify({ id, method, params, sessionId })) })
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data)
  if (m.id) return asks.get(m.id)?.(m.result ?? m.error)
  if (m.method === 'Target.attachedToTarget') send('Runtime.enable', {}, m.params.sessionId)
  if (m.method === 'Runtime.exceptionThrown') errs.push(`${at}: ${m.params.exceptionDetails.exception?.description?.slice(0, 200) ?? m.params.exceptionDetails.text}`)
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(`${at}: ${m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200)}`)
}
await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true })
await send('Runtime.enable')
const js = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }))?.result?.value
const [W, H] = (/Override size: (\d+)x(\d+)/.exec(sh('wm size')) ?? /(\d+)x(\d+)/.exec(sh('wm size'))).slice(1).map(Number)
const shot = (n) => writeFileSync(`${out}/${n}.png`, adb('exec-out', 'screencap', '-p'))
await js(`localStorage.setItem('nudged', '1'); heavenFeed.settle(${from - 1})`)
for (at = +from; at <= +to; at++) {
  const t = Date.now()
  if (at > +from) await js(`heavenFeed.settle(${at - 1})`)
  while (!(await js(`!!heavenFeed.floors.get(${at - 1})?.ready`)) && Date.now() - t < 12000) await wait(50)
  const ms = Date.now() - t
  await wait(900)
  shot(`${at}-1`)
  sh(`input tap ${W * .4 | 0} ${H * .45 | 0}; input swipe ${W * .35 | 0} ${H * .55 | 0} ${W * .7 | 0} ${H * .52 | 0} 500`)
  const fps = await js(`new Promise(r => { let n = 0, t = performance.now(); const f = () => { n++; performance.now() - t < 1000 ? requestAnimationFrame(f) : r(n) }; f() })`)
  shot(`${at}-2`)
  console.log(at, await js(`heavenFeed.appAt(${at - 1}).id`), `${ms}ms`, `${fps}fps`)
}
console.log(errs.length ? errs.join('\n') : 'no errors', '| 메모리', sh(`dumpsys meminfo ${pkg} | grep -m1 TOTAL`), '| 다시 켜짐', await js('performance.now() / 1000 | 0'), 's')
ws.close()
