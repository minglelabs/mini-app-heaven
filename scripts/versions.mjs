// 미니앱마다 내용의 지문(v)을 목록에 적는다. 앱은 이것으로 자기 안에 든 게임이 웹의 것과 같은지 안다: node scripts/versions.mjs <웹 폴더>
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

const files = (at) => !existsSync(at) ? [] : statSync(at).isDirectory()
  ? readdirSync(at).filter((n) => n !== '.DS_Store').sort().flatMap((n) => files(join(at, n))) : [at]

/** 미니앱 하나가 쓰는 파일. 한 폴더에 여럿이 살면(adslop) 그 페이지가 이름을 부르는 것만 센다. */
const parts = (web, app) => {
  if (!app.src) return [join(web, 'apps', app.id), join(web, 'sdk'), join(web, 'vendor')].flatMap(files)
  const page = join(web, app.src.split('?')[0]), dir = dirname(page), text = readFileSync(page, 'utf8')
  const near = files(dir).filter((f) => dirname(f) === dir && !f.endsWith('.html') && text.includes(basename(f)))
  const art = [...new Set(text.match(/\bassets\/\w+/g))].sort().flatMap((a) => files(join(dir, a)))
  return [page, ...near, ...art, ...files(join(web, 'sdk'))]
}

export const stamp = (web) => {
  const at = join(web, 'apps/index.json')
  const list = JSON.parse(readFileSync(at, 'utf8')).map((app) => {
    const h = createHash('sha256').update(app.src ?? '')
    for (const f of parts(web, app)) h.update(f.slice(web.length)).update(readFileSync(f))
    return { ...app, v: h.digest('hex').slice(0, 12) }
  })
  writeFileSync(at, JSON.stringify(list))
  return list
}

if (import.meta.main) console.log(stamp(process.argv[2]).length, '개')
