# 미니앱 만들기

[English](MAKING_MINI_APPS.md)

HTML 파일 하나면 됩니다. 가장 단순한 예: [`examples/reaction/index.html`](../examples/reaction/index.html)

1. `<title>`이 미니앱 이름, `<meta name="theme-color">`가 아래 정보 칸 색이 됩니다.
2. 앱 오른쪽 위 **올리기**에서 파일을 고르면 그 자리에서 돌려 볼 수 있습니다.
3. 버튼 문구와 링크를 넣으면 미니앱 아래에 버튼이 붙습니다. 내 앱, 가게, 브랜드로 보내는 광고 창구입니다.

## 넘기기와 손짓

미니앱도 손가락을 쓰고 피드도 손가락을 씁니다. 어떤 손짓을 쓰는지 적어 주면 나머지는 피드가 가져갑니다.

```html
<script src="/sdk/heaven.js" data-touch="tap"></script>
```

| `data-touch` | 미니앱이 쓰는 손짓 | 피드를 넘기는 곳 |
|---|---|---|
| `tap` (기본) | 두드리기 | 화면 어디서나 위아래로 밀기 |
| `x` | 두드리기, 좌우로 밀기 | 화면 어디서나 위아래로 밀기 |
| `all` | 전부 | 아래 정보 칸을 밀기 |

SDK를 넣지 않아도 올릴 때 자동으로 `tap`이 붙습니다.

## SDK

```js
heaven.loop((dt, t) => {})   // 화면에 보이는 동안만 매 프레임 불린다
heaven.ready()               // 첫 화면을 다 그렸다. 이때 피드에 나타난다
heaven.pointer({ down(x, y, id) {}, move(x, y, id, dx, dy) {}, up(x, y, id, cancelled) {} })
heaven.end({ ... })          // 한 판 끝. 버튼이 눈에 띄게 흔들린다
heaven.openLink()            // 달아 둔 링크 열기
heaven.tone(440), heaven.noise({ freq: 900 }), heaven.buzz(10)
heaven.save('best', 12); await heaven.load('best')
```

## 언어

```js
const text = heaven.text({
  en: { start: 'Tap to start', score: (n) => `${n} points` },
  ko: { start: '톡 눌러 시작', score: (n) => `${n}점` },
})
title.textContent = text.start
```

`heaven.text()`가 보는 사람의 언어를 고르고, 빠진 말은 `en`으로 채우고, 아랍어면 화면을 오른쪽부터 읽게 바꿉니다. 코드만 필요하면 `heaven.lang`을 쓰세요. `en ko ja zh-Hans zh-Hant es vi th id hi ar fr pt it de` 가운데 하나입니다.

`font-family: Heaven`은 앱 전체에서 쓰는 둥근 제목 글꼴이고, 15개 언어가 다 들어 있습니다.

## 이미 만든 것 가져오기

웹으로 만든 것이면 스크립트, 스타일, 그림, 소리를 모두 5MB 이하 HTML 파일 하나에 넣어서 그대로 올릴 수 있습니다.

- 자기 출처 없이 돌기 때문에 `localStorage`와 쿠키를 쓰면 오류가 납니다. `heaven.save`와 `heaven.load`를 쓰세요.
- 부르는 서버는 모든 출처의 요청을 받아 줘야 합니다(CORS).
- 네이티브 앱이나 다른 플랫폼 전용으로 만든 미니앱은 먼저 웹 페이지로 바꿔야 합니다.

## 지켜지는 것

- 미니앱은 출처가 없는 `sandbox` iframe에서만 돕니다. 피드의 저장소, 다른 미니앱, 화면 이동에 손댈 수 없습니다.
- 보이지 않는 미니앱은 멈춥니다. 피드를 넘기거나 링크를 열 수도 없습니다.
- 정보 칸의 플레이·클릭 수는 실제로 센 값입니다. 지금은 서버가 없어 이 기기에서 센 것만 보입니다.
