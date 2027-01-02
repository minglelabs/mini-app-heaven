// 정적 파일 서버. 미니앱은 출처가 없는(sandbox) iframe 에서 돌기 때문에 CORS 를 열어 둔다.
// 공개 서버(heaven.minglelabs.app)도 이것을 쓴다. 방문 기록은 남기지 않는다.
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { networkInterfaces } from 'node:os'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'

const root = resolve(import.meta.dirname, '../web')
const port = Number(process.env.PORT ?? 4180)
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
}
// /v/<지문>/… 은 그 지문의 미니앱 파일이다. 내용이 바뀌면 주소도 바뀌므로 Cloudflare 와 폰이 오래 간직해도 된다
const known = new Set(JSON.parse(await readFile(join(root, 'apps/index.json'), 'utf8')).map((app) => app.v).filter(Boolean))
const small = new Map() // 줄인 글 파일
const shrink = async (file, tag) => {
  if (small.get(file)?.tag !== tag) small.set(file, { tag, body: await promisify(gzip)(await readFile(file)) })
  return small.get(file).body
}

createServer(async (req, res) => {
  const no = (code, text) => res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*' }).end(text)
  try {
    if (!['GET', 'HEAD'].includes(req.method)) return no(405, 'Method not allowed')
    const [, v, rest] = /^\/v\/(\w+)(\/.*)$/.exec(new URL(req.url, 'http://x').pathname) ?? []
    let file = join(root, normalize(decodeURIComponent(rest ?? new URL(req.url, 'http://x').pathname)))
    if (file !== root && !file.startsWith(root + sep)) return no(403, 'Forbidden')
    let s = await stat(file)
    if (s.isDirectory()) s = await stat((file = join(file, 'index.html')))
    const size = s.size
    const tag = `"${size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"`
    const type = types[extname(file)] ?? 'application/octet-stream'
    const text = /^(text|application\/(json|manifest))|svg/.test(type)
    const head = {
      'content-type': type,
      'access-control-allow-origin': '*',
      'x-content-type-options': 'nosniff',
      etag: tag,
      vary: 'accept-encoding',
      // private: Cloudflare 가 마음대로 4시간씩 간직하게 바꾸지 못하게 한다
      // no-transform: 중간의 Cloudflare 가 페이지에 자기 통계 스크립트를 끼워 넣지 못하게 한다
      'cache-control': known.has(v) ? 'public, max-age=31536000, immutable, no-transform' : text ? 'private, no-cache, no-transform' : 'public, max-age=3600',
    }
    if (req.headers['if-none-match']?.replace(/W\//g, '').includes(tag)) return res.writeHead(304, head).end()
    if (text && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
      const body = await shrink(file, tag)
      return res.writeHead(200, { ...head, 'content-encoding': 'gzip', 'content-length': body.length }).end(req.method === 'HEAD' ? undefined : body)
    }
    // 사파리는 영상을 조각으로만 받는다
    const [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '') ?? []
    const part = from !== undefined && +from < size ? { start: +from, end: Math.min(to ? +to : size - 1, size - 1) } : null
    res.writeHead(part ? 206 : 200, {
      ...head,
      ...(part && { 'content-range': `bytes ${part.start}-${part.end}/${size}` }),
      'content-length': part ? part.end - part.start + 1 : size,
      'accept-ranges': 'bytes',
    })
    if (req.method === 'HEAD') return res.end()
    createReadStream(file, part ?? {}).on('error', () => res.destroy()).pipe(res)
  } catch (e) {
    if (res.headersSent) return res.destroy()
    e.code === 'ENOENT' || e.code === 'ENOTDIR' ? no(404, 'Not found') : no(400, 'Bad request')
  }
}).listen(port, () => {
  const lan = Object.values(networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal)?.address
  console.log(`http://localhost:${port}`)
  if (lan) console.log(`On a phone (same Wi-Fi): http://${lan}:${port}`)
})
