// 웹 전체를 app/www 에 모으고 언어별 앱 이름을 만든다: node app/build.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const here = import.meta.dirname
rmSync(join(here, 'www'), { recursive: true, force: true })
cpSync(join(here, '../web'), join(here, 'www'), { recursive: true, filter: (f) => !/\.DS_Store$|\/apps\/adslop$/.test(f) })
// 목록에 web 이라고 적힌 미니앱(AdSlop 게임)은 웹 피드에만 나오고 스토어 앱에는 담지 않는다
const list = JSON.parse(readFileSync(join(here, 'www/apps/index.json'), 'utf8')).filter((a) => !a.web)
writeFileSync(join(here, 'www/apps/index.json'), JSON.stringify(list))

// 앱 이름은 web/shell/i18n.js 의 brand 를 그대로 쓴다. [아이폰, 안드로이드] 폴더 이름
const names = { ko: ['ko', 'ko'], ja: ['ja', 'ja'], 'zh-Hans': ['zh-Hans', 'zh'], 'zh-Hant': ['zh-Hant', 'zh-rTW'] }
const text = readFileSync(join(here, '../web/shell/i18n.js'), 'utf8')
for (const [lang, [ios, android]] of Object.entries(names)) {
  const name = text.match(new RegExp(`\\n  '?${lang}'?: \\{\\s+brand: '([^']+)'`))[1]
  mkdirSync(join(here, `ios/Names/${ios}.lproj`), { recursive: true })
  writeFileSync(join(here, `ios/Names/${ios}.lproj/InfoPlist.strings`), `"CFBundleDisplayName" = "${name}";\n`)
  mkdirSync(join(here, `android/app/src/main/res/values-${android}`), { recursive: true })
  writeFileSync(join(here, `android/app/src/main/res/values-${android}/strings.xml`), `<resources><string name="name">${name}</string></resources>\n`)
}
console.log('app/www')
