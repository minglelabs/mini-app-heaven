// 올린 앱을 받는 서버는 아직 없다. 올린 앱은 IndexedDB 에, 숫자와 좋아요는 localStorage 에, 전부 이 기기에만 남긴다.
const read = (k, d) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d }
}
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v))

export const getStats = (id) => read(`stats:${id}`, {})
export const countUp = (id, what) => {
  const s = getStats(id)
  s[what] = (s[what] ?? 0) + 1
  write(`stats:${id}`, s)
}

export const isLiked = (id) => read('likes', []).includes(id)
export const toggleLike = (id) => {
  const likes = new Set(read('likes', []))
  const on = !likes.delete(id)
  if (on) likes.add(id)
  write('likes', [...likes])
  return on
}

// 미니앱이 남기는 값. 앱마다 이름을 나누고 크기를 제한한다.
export const loadSave = (id, key) => read(`save:${id}`, {})[key]
export const saveSave = (id, key, value) => {
  const all = { ...read(`save:${id}`, {}), [String(key).slice(0, 40)]: value }
  if (JSON.stringify(all).length < 20_000) write(`save:${id}`, all)
}

const db = () => new Promise((ok, no) => {
  const r = indexedDB.open('mini-app-heaven', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('apps', { keyPath: 'id' })
  r.onsuccess = () => ok(r.result)
  r.onerror = () => no(r.error)
})
const run = async (mode, fn) => {
  const store = (await db()).transaction('apps', mode).objectStore('apps')
  return new Promise((ok, no) => {
    const r = fn(store)
    r.onsuccess = () => ok(r.result)
    r.onerror = () => no(r.error)
  })
}
export const myApps = () => run('readonly', (s) => s.getAll())
export const addMyApp = (app) => run('readwrite', (s) => s.put(app))
export const removeMyApp = async (id) => {
  await run('readwrite', (s) => s.delete(id))
  for (const k of ['stats', 'save']) localStorage.removeItem(`${k}:${id}`)
}
