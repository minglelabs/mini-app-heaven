# Making a mini app

[한국어](MAKING_MINI_APPS.ko.md)

One HTML file is all it takes. The simplest example is [`examples/reaction/index.html`](../examples/reaction/index.html).

1. `<title>` becomes the mini app's name, and `<meta name="theme-color">` colours the info bar under it.
2. Tap **Post** at the top right and choose your file. You can play it right there.
3. Add a button label and a link, and your mini app gets a button. This is where you send people to your own app, shop or brand.

## Swipes and touches

Your mini app needs the finger, and so does the feed. Say which gestures you use and the feed takes the rest.

```html
<script src="/sdk/heaven.js" data-touch="tap"></script>
```

| `data-touch` | Your mini app gets | People change floors by |
|---|---|---|
| `tap` (default) | taps | swiping up or down anywhere |
| `x` | taps and sideways drags | swiping up or down anywhere |
| `all` | everything | swiping the info bar at the bottom |

If you leave the SDK out, it is added with `tap` when you post.

## SDK

```js
heaven.loop((dt, t) => {})   // called every frame, only while on screen
heaven.ready()               // your first picture is drawn; the feed shows you now
heaven.pointer({ down(x, y, id) {}, move(x, y, id, dx, dy) {}, up(x, y, id, cancelled) {} })
heaven.end({ ... })          // a round is over; your button gives a little shake
heaven.openLink()            // open the link you attached
heaven.tone(440), heaven.noise({ freq: 900 }), heaven.buzz(10)
heaven.save('best', 12); await heaven.load('best')
```

## Languages

```js
const text = heaven.text({
  en: { start: 'Tap to start', score: (n) => `${n} points` },
  ko: { start: '톡 눌러 시작', score: (n) => `${n}점` },
})
title.textContent = text.start
```

`heaven.text()` picks the viewer's language, fills in anything missing from `en`, and turns the page right-to-left for Arabic. If you only need the code, `heaven.lang` is one of `en ko ja zh-Hans zh-Hant es vi th id hi ar fr pt it de`.

`font-family: Heaven` is the round display type used across the app. It covers all 15 languages.

## Bringing in something you already made

A web build works as long as everything is inside that one file, up to 5 MB: scripts, styles, images and sounds.

- It runs without an origin of its own, so `localStorage` and cookies throw. Use `heaven.save` and `heaven.load`.
- Servers you call have to accept requests from any origin (CORS).
- Native apps, and mini apps written for another platform's own runtime, have to become a web page first.

## What is guaranteed

- Mini apps only run in a `sandbox` iframe without an origin. They cannot reach the feed's storage, other mini apps or the page's address.
- A mini app that is off screen is stopped. It cannot swipe the feed or open links either.
- Plays and clicks in the info bar are real counts. There is no server yet, so they are counted on this device only.
