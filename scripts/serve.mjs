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
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
}

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let file = join(root, normalize(path))
  if (!file.startsWith(root)) return res.writeHead(403).end()
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html')
    await stat(file)
  } catch {
    return res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found')
  }
  res.writeHead(200, {
    'content-type': types[extname(file)] ?? 'application/octet-stream',
    'access-control-allow-origin': '*',
    'cache-control': 'no-cache',
  })
  createReadStream(file).pipe(res)
}).listen(port, () => {
  const lan = Object.values(networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal)?.address
  console.log(`http://localhost:${port}`)
  if (lan) console.log(`On a phone (same Wi-Fi): http://${lan}:${port}`)
})
