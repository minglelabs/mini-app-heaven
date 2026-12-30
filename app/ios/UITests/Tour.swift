import XCTest

/// 실제 폰에서 손가락으로 여섯 층을 돌며 화면을 남긴다.
final class Tour: XCTestCase {
  let app = XCUIApplication()

  func shot(_ name: String) {
    let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    a.name = name
    a.lifetime = .keepAlways
    add(a)
  }
  func at(_ x: Double, _ y: Double) -> XCUICoordinate { app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)) }
  func up() { at(0.3, 0.93).press(forDuration: 0.02, thenDragTo: at(0.3, 0.35), withVelocity: 1800, thenHoldForDuration: 0) }

  func testTour() {
    app.launch()
    sleep(3)
    shot("0-start")
    for i in 1...6 {
      at(0.5, 0.45).tap(); at(0.35, 0.5).tap(); at(0.65, 0.4).tap()
      at(0.2, 0.55).press(forDuration: 0.02, thenDragTo: at(0.8, 0.5))
      sleep(1)
      shot("\(i)-played")
      up()
      sleep(2)
      shot("\(i)-next")
    }
    XCTAssertEqual(app.state, .runningForeground)
  }

  func testShareAndCreate() {
    app.launch()
    sleep(3)
    let bar = app.webViews.buttons
    shot("a-first")
    for (i, b) in bar.allElementsBoundByIndex.enumerated() { print("BUTTON \(i) \(b.label) \(b.frame) \(b.isHittable)") }
    at(0.93, 0.905).tap()
    sleep(3)
    shot("b-share")
    app.terminate(); app.launch(); sleep(3)
    at(0.85, 0.075).tap()
    sleep(2)
    shot("c-create")
    at(0.5, 0.35).tap()
    sleep(3)
    shot("d-pick")
  }
}
