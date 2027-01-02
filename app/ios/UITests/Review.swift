import XCTest

/// 앱 심사에 보낼 화면: 홈에서 열기 → 여섯 층 놀기 → 공유 → HTML 파일 올리기 → 놀기 → 지우기
final class Review: XCTestCase {
  let app = XCUIApplication()
  func at(_ x: Double, _ y: Double) -> XCUICoordinate { app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)) }
  func up() { at(0.3, 0.93).press(forDuration: 0.02, thenDragTo: at(0.3, 0.35), withVelocity: 1800, thenHoldForDuration: 0); usleep(1_600_000) }
  func drag(_ a: (Double, Double), _ b: (Double, Double)) { at(a.0, a.1).press(forDuration: 0.02, thenDragTo: at(b.0, b.1), withVelocity: 900, thenHoldForDuration: 0) }
  func start() {
    app.launchArguments = ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
    app.launch()
    sleep(3)
  }

  /// 녹화 전에 파일 고르는 화면이 무엇을 보여 주는지 본다
  func testLook() {
    start()
    app.buttons["Post"].firstMatch.tap(); sleep(2)
    at(0.5, 0.35).tap(); sleep(4)
    let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.lifetime = .keepAlways; a.name = "picker"; add(a)
    print("TREE\n" + app.debugDescription)
  }

  /// 녹화 전 준비: 파일 화면의 시작 위치를 앱 폴더로 옮긴다. "최근"에는 폰 주인의 개인 파일이 보이기 때문이다
  func testPrepare() {
    start()
    app.buttons["Post"].firstMatch.tap(); sleep(2)
    at(0.5, 0.35).tap(); sleep(3)
    app.buttons["Browse"].firstMatch.tap(); sleep(2)
    print("ROOT\\n" + app.debugDescription)
    let phone = app.cells.containing(NSPredicate(format: "label CONTAINS 'On My iPhone'")).firstMatch
    if phone.waitForExistence(timeout: 3) { phone.tap(); sleep(2) }
    let folder = app.cells.matching(NSPredicate(format: "label CONTAINS 'Mini App Heaven'")).firstMatch
    if folder.waitForExistence(timeout: 3) { folder.tap(); sleep(2) }
    print("FOLDER\\n" + app.debugDescription)
    app.buttons["Cancel"].firstMatch.tap(); sleep(1)
    at(0.5, 0.35).tap(); sleep(3)
    let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.lifetime = .keepAlways; a.name = "reopened"; add(a)
  }

  /// 모든 층을 손가락으로 한 번씩 놀아 보고 층마다 두 장씩 남긴다
  func testAll() {
    start()
    for n in 1...36 {
      if n > 1 { up() }
      let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot(), quality: .low); a.lifetime = .keepAlways; a.name = String(format: "f%02d-1", n); add(a)
      at(0.4, 0.5).tap(); drag((0.35, 0.6), (0.65, 0.55)); usleep(700_000)
      let b = XCTAttachment(screenshot: XCUIScreen.main.screenshot(), quality: .low); b.lifetime = .keepAlways; b.name = String(format: "f%02d-2", n); add(b)
    }
    XCTAssertTrue(app.staticTexts["Floor 36"].exists)
  }

  /// 심사용 녹화. 결과는 xcresult 안의 화면 녹화로 남는다
  func testReview() {
    XCUIDevice.shared.press(.home); sleep(2)
    start()
    for (x, y) in [(0.35, 0.4), (0.6, 0.5), (0.5, 0.35)] { at(x, y).tap(); usleep(700_000) }
    sleep(1); up()
    for _ in 0..<5 { at(0.5, 0.45).tap(); usleep(600_000) }
    up()
    for _ in 0..<5 { at(0.5, 0.45).tap(); usleep(900_000) }
    up()
    drag((0.35, 0.6), (0.7, 0.6)); drag((0.7, 0.6), (0.3, 0.6)); drag((0.3, 0.6), (0.6, 0.6)); sleep(1)
    up()
    for (x, y) in [(0.25, 0.35), (0.5, 0.45), (0.75, 0.55), (0.5, 0.3)] { at(x, y).tap(); usleep(400_000) }
    up()
    drag((0.2, 0.4), (0.8, 0.55)); drag((0.8, 0.5), (0.25, 0.3)); sleep(1)

    app.buttons["Post"].firstMatch.tap(); sleep(2)
    at(0.5, 0.35).tap(); sleep(3)
    let file = app.cells.matching(NSPredicate(format: "label CONTAINS 'reflex-age'")).firstMatch
    XCTAssertTrue(file.waitForExistence(timeout: 5)); file.tap(); sleep(3)
    app.buttons["Post to Heaven"].firstMatch.tap(); sleep(3)
    at(0.5, 0.5).tap(); sleep(2); at(0.5, 0.5).tap(); sleep(2)
    let trash = app.buttons["Delete"].firstMatch
    trash.tap(); usleep(700_000); trash.tap(); sleep(3)
    XCTAssertFalse(trash.exists && trash.isHittable)
  }
}
