# Mini App Heaven

[한국어](README.ko.md)

**One swipe up.** A feed of mini apps you play the moment they land.

[![Watch the promo](docs/media/poster.jpg)](promo/mini-app-heaven-promo.mp4)

Not a feed you watch. A feed you play. Swipe up and the next game or toy is already in your hands. No install, no start button, no loading screen.

- **Play**: swipe up. The next mini app starts right away.
- **Make**: post a single HTML file and it takes its place in the feed.
- **Advertise**: add one button to your mini app and send people to your own app, shop or brand. An ad they play instead of skip.

![Smash Monday, Gimbap Slicer, Stairs to Heaven, Duck Slide, Jelly Choir and Fingertip Galaxy](docs/media/apps.webp)

## Run it

All you need is Node 22 or later. There is nothing to install.

```bash
npm start
```

This opens on `http://localhost:4180`. It also prints an address for phones on the same Wi-Fi.

## iPhone and Android apps

Both apps are thin shells in `app/` that carry the whole `web/` folder inside, so they work offline. Copy the web files in first, every time they change.

```bash
node app/build.mjs
cd app/ios && xcodegen && open MiniAppHeaven.xcodeproj
cd app/android && gradle :app:bundleRelease
```

The Android upload key lives outside this repo. Store images are in `app/store/`.

## The public feed

https://heaven.minglelabs.app runs on our own Windows computer (Docker, container `heaven`, with its own Cloudflare tunnel `heaven-tunnel`). To publish what you committed:

```sh
scripts/deploy.sh
```

It rolls back by itself if the new version does not start. The apps (1.2 and later) start with the mini apps they carry, read this feed's list, and open only new or changed mini apps from here, so a new mini app needs no store update. Each mini app's fingerprint (`v`, `scripts/versions.mjs`) tells them which ones changed.

## Games from AdSlop

30 floors come from [AdSlop](https://github.com/minglelabs/adslop) (15 game pages, some with several maps). They live in `web/apps/adslop` and are generated, so change them in AdSlop or in `scripts/adslop` and import again:

```sh
node scripts/adslop/import.mjs <adslop>/site <three@0.128>/build/three.min.js
```

The store apps carry them too. Their opening films are left out: a floor starts playing at once. To check them, run `PORT=4181 node scripts/serve.mjs` and the `app/store/adslop-*.mjs` scripts.

## Languages

The app and all six mini apps speak 15 languages: English, 한국어, 简体中文, 繁體中文, 日本語, Español, Tiếng Việt, ไทย, Bahasa Indonesia, हिन्दी, العربية, Français, Português, Italiano and Deutsch. The app follows the phone's language, falls back to English, and can be switched from the globe at the top. Mini apps are told which language to speak.

## Read more

- [Making a mini app](docs/MAKING_MINI_APPS.md): from one HTML file to the SDK
- [Promo storyboard](docs/STORYBOARD.md): what each shot is for and how to rebuild the film (in Korean)

## Where this stands

The first goal was the promo film, and it is done. Every phone screen in it is a recording of the real app in this repo being touched.

What is missing is posting for everyone. A mini app you post today is stored only on the device you posted it from. Putting it in other people's feeds is the next step.
