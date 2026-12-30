// 아이폰 앱 아이콘과 플레이 스토어 아이콘을 web/shell/icon.svg 에서 만든다: node app/icon.mjs
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const here = import.meta.dirname
const svg = readFileSync(join(here, '../web/shell/icon.svg'), 'utf8').replace(' rx="16"', '') // 모서리는 스토어가 깎는다
mkdirSync(join(here, 'store'), { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
for (const [size, file] of [[1024, 'ios/Assets.xcassets/AppIcon.appiconset/icon.png'], [512, 'store/play-icon.png']]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<body style="margin:0;background:#ff5a1f">${svg.replace('<svg ', `<svg style="display:block;width:${size}px" `)}`)
  await page.screenshot({ path: join(here, file) })
}
await browser.close()
