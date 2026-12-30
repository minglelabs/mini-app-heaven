// 정적 파일 서버. 미니앱은 출처가 없는(sandbox) iframe 에서 돌기 때문에 CORS 를 열어 둔다.
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { networkInterfaces } from 'node:os'

const root = resolve(import.meta.dirname, '../web')
const port = Number(process.env.PORT ?? 4180)
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
}

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let file = join(root, normalize(path))
  if (!file.startsWith(root)) return res.writeHead(403).end()
  let size
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html')
    size = (await stat(file)).size
  } catch {
    return res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found')
  }
  // 사파리는 영상을 조각으로만 받는다
  const [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '') ?? []
  const part = from !== undefined && +from < size ? { start: +from, end: Math.min(to ? +to : size - 1, size - 1) } : null
  res.writeHead(part ? 206 : 200, {
    ...(part && { 'content-range': `bytes ${part.start}-${part.end}/${size}` }),
    'content-length': part ? part.end - part.start + 1 : size,
    'accept-ranges': 'bytes',
    'content-type': types[extname(file)] ?? 'application/octet-stream',
    'access-control-allow-origin': '*',
    'cache-control': 'no-cache',
  })
  createReadStream(file, part ?? {}).pipe(res)
}).listen(port, () => {
  const lan = Object.values(networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal)?.address
  console.log(`http://localhost:${port}`)
  if (lan) console.log(`On a phone (same Wi-Fi): http://${lan}:${port}`)
})
