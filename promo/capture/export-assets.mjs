// 게임이 캔버스로 그린 그림과 글자 블록 좌표를 Blender 에서 쓰도록 내보낸다.
import { writeFile, mkdir } from 'node:fs/promises'
import { open, SAY, serve, URL_BASE, WORK } from './browser.mjs'

const stop = process.env.SERVED ? () => {} : await serve()
const rig = await open({ clock: false, url: `${URL_BASE}apps/gimbap/` })
await mkdir(`${WORK}/tex`, { recursive: true })
const out = await rig.page.evaluate(async ({ tower, bricks }) => {
  const art = await import('/apps/gimbap/art.js')
  const { toCells, latinRow } = await import('/apps/monday/letters.js')
  // 한글은 앱에서 쓰는 네모난 글자 그대로, 라틴 글자는 넓게 한 줄로
  const brick = async (w) => /[A-Z]/.test(w) ? latinRow([...w], 41, 24).reverse().flatMap((r, y) => r.flatMap((on, x) => (on ? [{ x: x - 20, y }] : []))) : Promise.all([...w].map((ch) => toCells(ch)))
  return {
    png: {
      cut1: art.crossSection(1, 2048).toDataURL(), cut2: art.crossSection(2, 2048).toDataURL(), cut3: art.crossSection(3, 2048).toDataURL(),
      seaweed: art.seaweed().toDataURL(), wood: art.wood().toDataURL(),
    },
    cells: { tower: await toCells(tower), bricks: await Promise.all(bricks.map(brick)) },
  }
}, SAY)
for (const [k, v] of Object.entries(out.png)) await writeFile(`${WORK}/tex/${k}.png`, Buffer.from(v.split(',')[1], 'base64'))
await writeFile(`${WORK}/cells.json`, JSON.stringify(out.cells))
console.log(Object.keys(out.png).join(' '), SAY.tower, `${out.cells.tower.length}칸`, SAY.bricks.join(' '), `${out.cells.bricks.flat(2).length}칸`)
await rig.close()
stop()
