#if DEBUG
import UIKit
import WebKit

/// 시험용 빌드에서 --selftest 로 켜면 층을 돌며 화면과 오류를 Documents/selftest 에 남긴다. 스토어용 빌드에는 들어가지 않는다.
@MainActor final class SelfTest {
  static let on = CommandLine.arguments.contains("--selftest")
  static let watch = """
    window.__log = []; addEventListener('error', e => __log.push('error ' + (e.message || e.target?.src)), true);
    addEventListener('unhandledrejection', e => __log.push('reject ' + e.reason));
    if (parent !== window) { const say = m => parent.postMessage({ selftest: m }, '*');
      addEventListener('error', e => say('error ' + (e.message || e.target?.src)), true); addEventListener('unhandledrejection', e => say('reject ' + e.reason));
      const tap = (x, y) => { const el = document.elementFromPoint(x, y) || document.body; for (const t of ['pointerdown', 'pointerup'])
        el.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 7, isPrimary: true, clientX: x, clientY: y, screenX: x, screenY: y })) };
      let n = 0, frames = 0, t0 = 0, busy = 0, sizes = new Set(); const R = requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => R(t => { const a = performance.now(); cb(t); busy += performance.now() - a }); const f = () => { frames++; const c = document.querySelector('canvas'); c && sizes.add(c.width); R(f) };
      addEventListener('message', e => { if (e.data?.type === 'enter' && !t0) { t0 = performance.now(); frames = busy = 0; f();
        const k = setInterval(() => { tap(innerWidth * (.25 + .5 * Math.random()), innerHeight * (.3 + .4 * Math.random())); if (++n > 9) { clearInterval(k); const s = performance.now() - t0, f0 = frames, b0 = busy; say(document.title + ': fps ' + Math.round(f0 / s * 1000) + ', script ' + (b0 / f0).toFixed(1) + 'ms'); setTimeout(() => say(document.title + ': later fps ' + Math.round((frames - f0) / 2) + ', script ' + ((busy - b0) / (frames - f0)).toFixed(1) + 'ms, canvas ' + [...sizes]), 2000) } }, 250) } })
    } else addEventListener('message', e => e.data?.selftest && __log.push(document.querySelectorAll('h2').length + ' ' + e.data.selftest))
    """
  let web: WKWebView
  let folder = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("selftest")
  init(_ web: WKWebView) { self.web = web }

  func shot(_ name: String) {
    guard let window = web.window else { return }
    let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in window.drawHierarchy(in: window.bounds, afterScreenUpdates: true) }
    try? image.jpegData(compressionQuality: 0.8)?.write(to: folder.appendingPathComponent(name + ".jpg"))
  }
  func js(_ s: String) async -> String { "\((try? await web.evaluateJavaScript(s)) ?? "nil")" }
  func wait(_ s: Double) async { try? await Task.sleep(nanoseconds: UInt64(s * 1e9)) }

  /// 게임을 하나씩 바로 연다. 안쪽 틀의 30장 제한 없이 폰이 낼 수 있는 속도를 잰다.
  func solo() async {
    try? FileManager.default.removeItem(at: folder)
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    var log = ""
    for id in ["monday", "gimbap", "stairs", "duck", "jelly", "galaxy"] {
      web.load(URLRequest(url: URL(string: "heaven://app/apps/\(id)/")!)); await wait(1.5)
      _ = await js("""
        (() => { window.__f = 0; window.__b = 0; const R = requestAnimationFrame.bind(window);
        window.requestAnimationFrame = cb => R(t => { const a = performance.now(); cb(t); __b += performance.now() - a }); const f = () => { __f++; R(f) }; f(); window.__p = [performance.now(), 0, 0];
        window.__rate = () => { const n = performance.now(), s = Math.round((__f - __p[1]) / (n - __p[0]) * 1000) + 'fps/' + ((__b - __p[2]) / (__f - __p[1])).toFixed(1) + 'ms'; __p = [n, __f, __b]; return s };
        const tap = (x, y) => { const el = document.elementFromPoint(x, y) || document.body; for (const t of ['pointerdown', 'pointerup']) el.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 7, isPrimary: true, clientX: x, clientY: y, screenX: x, screenY: y })) };
        setInterval(() => tap(innerWidth * (.25 + .5 * Math.random()), innerHeight * (.3 + .4 * Math.random())), 250); return 1 })()
        """)
      var rates = [String]()
      for _ in 0..<4 { await wait(1.4); rates.append(await js("__rate()")) }
      log += id + " " + rates.joined(separator: "  ") + "  canvas " + (await js("document.querySelector('canvas').width")) + "\n"
    }
    try? log.write(to: folder.appendingPathComponent("log.txt"), atomically: true, encoding: .utf8)
  }

  /// 스토어에 쓸 화면 고르기: 층마다 0.6초 간격으로 여덟 장씩 찍는다.
  func shots() async {
    try? FileManager.default.removeItem(at: folder)
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    while await js("document.querySelector('.floor.ready') ? 1 : 0") != "1" { await wait(0.05) }
    _ = await js("localStorage.setItem('nudged', '1')")
    for i in 1...6 {
      await wait(0.7)
      for k in 0..<8 { shot("\(i)-\(k)"); await wait(0.6) }
      _ = await js("heavenFeed.settle(heavenFeed.current + 1); 1")
    }
    _ = await js("document.querySelector('#up').click(); 1"); await wait(1); shot("create")
    try? "done".write(to: folder.appendingPathComponent("done"), atomically: true, encoding: .utf8)
  }

  func run() async {
    await MainActor.run { UIApplication.shared.isIdleTimerDisabled = true }
    if CommandLine.arguments.contains("--shots") { return await shots() }
    if CommandLine.arguments.contains("--solo") { return await solo() }
    try? FileManager.default.removeItem(at: folder)
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let start = Date()
    var log = ""
    while await js("document.querySelector('.floor.ready') ? 1 : 0") != "1", Date().timeIntervalSince(start) < 20 { await wait(0.05) }
    log += "first floor ready after \(Int(Date().timeIntervalSince(start) * 1000)) ms\n"
    let floors = CommandLine.arguments.last.flatMap { Int($0) } ?? 36 // --selftest 9 이면 9층까지만
    for i in 1...floors {
      await wait(4.2)
      shot("floor\(i)")
      log += "\(i) " + (await js("heavenFeed.appAt(heavenFeed.current).id + ' ' + (heavenFeed.appAt(heavenFeed.current).src ?? '') + ' ready=' + heavenFeed.floors.get(heavenFeed.current).ready")) + "\n"
      log += "  \(Int(Date().timeIntervalSince(start)))s 앱 상태 \(await MainActor.run { UIApplication.shared.applicationState.rawValue }) 회색 \(UIAccessibility.isGrayscaleEnabled) 절전 \(ProcessInfo.processInfo.isLowPowerModeEnabled)\n"
      try? log.write(to: folder.appendingPathComponent("log.txt"), atomically: true, encoding: .utf8)
      _ = await js("heavenFeed.settle(heavenFeed.current + 1); 1")
    }
    // 올리기 → 피드 → 지우기
    _ = await js("document.querySelector('#up').click(); 1"); await wait(1); shot("create")
    _ = await js("""
      (() => { const d = new DataTransfer(); d.items.add(new File(['<title>Test</title><body style="background:#fc0"><h1>Hello</h1>'], 't.html', { type: 'text/html' }));
      const i = document.querySelector('.drop input'); i.files = d.files; i.dispatchEvent(new Event('change')); return 1 })()
      """); await wait(1.5); shot("picked")
    _ = await js("document.querySelector('.publish').click(); 1"); await wait(2); shot("posted")
    log += "posted=" + (await js("heavenFeed.appAt(heavenFeed.current).title")) + "\n"
    _ = await js("document.querySelector('.mine .trash').click(); document.querySelector('.mine .trash').click(); 1"); await wait(1.5); shot("removed")
    log += "after delete mine=" + (await js("heavenFeed.apps.filter(a => a.mine).length")) + " now=" + (await js("heavenFeed.appAt(heavenFeed.current).id")) + "\n"
    log += (await js("JSON.stringify([document.documentElement.lang, innerWidth, innerHeight, __log])")) + "\n"
    try? log.write(to: folder.appendingPathComponent("log.txt"), atomically: true, encoding: .utf8)
    try? "done".write(to: folder.appendingPathComponent("done"), atomically: true, encoding: .utf8)
  }
}
#endif
