// 게임이 캔버스로 그린 그림과 글자 블록 좌표를 Blender 에서 쓰도록 내보낸다.
import { writeFile, mkdir } from 'node:fs/promises'
import { open, serve, URL_BASE } from './browser.mjs'

const stop = process.env.SERVED ? () => {} : await serve()
const rig = await open({ clock: false, url: `${URL_BASE}apps/gimbap/` })
await mkdir('promo/work/tex', { recursive: true })
const out = await rig.page.evaluate(async () => {
  const art = await import('/apps/gimbap/art.js')
  const { toCells } = await import('/apps/monday/letters.js')
  return {
    png: {
      cut1: art.crossSection(1, 2048).toDataURL(), cut2: art.crossSection(2, 2048).toDataURL(), cut3: art.crossSection(3, 2048).toDataURL(),
      seaweed: art.seaweed().toDataURL(), wood: art.wood().toDataURL(),
    },
    cells: { 월요일: await toCells('월요일'), 보: await toCells('보'), 는: await toCells('는'), 숏: await toCells('숏'), 폼: await toCells('폼') },
  }
})
for (const [k, v] of Object.entries(out.png)) await writeFile(`promo/work/tex/${k}.png`, Buffer.from(v.split(',')[1], 'base64'))
await writeFile('promo/work/cells.json', JSON.stringify(out.cells))
console.log(Object.keys(out.png).join(' '), Object.entries(out.cells).map(([k, v]) => `${k} ${v.length}칸`).join(' '))
await rig.close()
stop()
