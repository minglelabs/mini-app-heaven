import UIKit
import WebKit

@main final class AppDelegate: UIResponder, UIApplicationDelegate {
  var window: UIWindow?
  func application(_ app: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    window = UIWindow(frame: UIScreen.main.bounds)
    window?.rootViewController = Page()
    window?.makeKeyAndVisible()
    return true
  }
}

/// 웹 전체가 앱 안에 있다. heaven://app/... 주소는 모두 www 폴더의 파일이다.
final class Page: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
  private let home = URL(string: "heaven://app/")!
  private var web: WKWebView!
  private var light = false
  private let tap = UIImpactFeedbackGenerator(style: .light)
  override var preferredStatusBarStyle: UIStatusBarStyle { light ? .lightContent : .darkContent }

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = UIColor(named: "Launch")
    let config = WKWebViewConfiguration()
    config.setURLSchemeHandler(Files(), forURLScheme: "heaven")
    config.allowsInlineMediaPlayback = true
    config.userContentController.add(Weak(self), name: "heaven")
    #if DEBUG
    if SelfTest.on { config.userContentController.addUserScript(WKUserScript(source: SelfTest.watch, injectionTime: .atDocumentStart, forMainFrameOnly: false)) }
    #endif
    web = WKWebView(frame: view.bounds, configuration: config)
    web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    web.isOpaque = false
    web.backgroundColor = .clear
    web.scrollView.contentInsetAdjustmentBehavior = .never
    web.scrollView.bounces = false
    web.allowsLinkPreview = false
    web.navigationDelegate = self
    web.uiDelegate = self
    #if DEBUG
    web.isInspectable = true
    #endif
    view.addSubview(web)
    web.load(URLRequest(url: home))
    #if DEBUG
    if SelfTest.on { Task { await SelfTest(web).run() } }
    #endif
  }

  /// 피드 화면이 보낸 말만 듣는다. 미니앱은 안쪽 틀에서 돌므로 여기서 걸러진다.
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
    guard m.frameInfo.isMainFrame, let body = m.body as? [String: Any] else { return }
    switch body["type"] as? String {
    case "bar":
      light = body["light"] as? Bool ?? false
      setNeedsStatusBarAppearanceUpdate()
    case "buzz":
      tap.impactOccurred()
    case "share":
      guard let text = body["text"] as? String, presentedViewController == nil else { return }
      present(UIActivityViewController(activityItems: [text], applicationActivities: nil), animated: true)
    default: break
    }
  }

  // 앱이 뒤에 있는 동안 iOS 가 화면의 메모리를 거둬 가면 다시 연다
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.load(URLRequest(url: home)) }

  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    let main = a.targetFrame?.isMainFrame ?? false
    // 피드 화면 자체는 다른 곳으로 떠나지 않는다
    if main, a.request.url?.scheme != "heaven" { return decisionHandler(.cancel) }
    decisionHandler(.allow)
  }

  // 새 창으로 여는 링크는 사파리에서 연다
  func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    if let url = a.request.url, ["http", "https"].contains(url.scheme ?? "") { UIApplication.shared.open(url) }
    return nil
  }
}

/// 웹뷰가 화면을 붙잡아 두지 않게 한다.
private final class Weak: NSObject, WKScriptMessageHandler {
  weak var to: WKScriptMessageHandler?
  init(_ to: WKScriptMessageHandler) { self.to = to }
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { to?.userContentController(c, didReceive: m) }
}

final class Files: NSObject, WKURLSchemeHandler {
  private let root = Bundle.main.resourceURL!.appendingPathComponent("www").standardizedFileURL
  private let work = DispatchQueue(label: "files", qos: .userInitiated, attributes: .concurrent)
  private var open = Set<ObjectIdentifier>() // 메인 스레드에서만 만진다. 멈춘 요청에는 답하면 안 된다
  private let types = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8",
                       "json": "application/json; charset=utf-8", "svg": "image/svg+xml", "png": "image/png", "webp": "image/webp", "woff2": "font/woff2"]

  func webView(_ w: WKWebView, stop t: WKURLSchemeTask) { open.remove(ObjectIdentifier(t)) }

  func webView(_ w: WKWebView, start t: WKURLSchemeTask) {
    let id = ObjectIdentifier(t), url = t.request.url!
    open.insert(id)
    work.async { [self] in
      let path = url.path.isEmpty || url.absoluteString.hasSuffix("/") ? url.path + "/index.html" : url.path
      let file = root.appendingPathComponent(path).standardizedFileURL
      let body = file.path.hasPrefix(root.path + "/") ? try? Data(contentsOf: file, options: .mappedIfSafe) : nil
      // 미니앱은 출처가 없는 틀에서 돌기 때문에 다른 출처에도 파일을 내준다
      let head = ["Content-Type": types[file.pathExtension] ?? "application/octet-stream", "Content-Length": "\(body?.count ?? 0)",
                  "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store"]
      let answer = HTTPURLResponse(url: url, statusCode: body == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: head)!
      DispatchQueue.main.async {
        guard self.open.remove(id) != nil else { return }
        t.didReceive(answer)
        t.didReceive(body ?? Data())
        t.didFinish()
      }
    }
  }
}
