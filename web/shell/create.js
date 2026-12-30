// 올리기 화면. HTML 파일 하나를 고르면 그 자리에서 돌려 보고, 이름과 버튼을 달아 피드에 올린다.
import { icon } from './icons.js'
import { safeUrl, withSdk } from './feed.js'
import { addMyApp } from './store.js'
import { lang, t } from './i18n.js'
import { bar } from './native.js'

const MAX = 5 * 1024 * 1024

export const openCreate = (onPublish) => {
  const el = document.createElement('div')
  el.className = 'create'
  el.innerHTML = `
    <form>
      <header>
        <h1>${t('create')}</h1>
        <button type="button" class="close" aria-label="${t('close')}">${icon.close}</button>
      </header>
      <label class="drop">
        <input type="file" accept=".html,text/html" hidden>
        <span class="pick">${icon.file}<b>${t('pick')}</b><small>${t('pickHint')}</small><small>${t('here')}</small></span>
      </label>
      <label class="field"><span>${t('name')}</span><input name="title" maxlength="32" dir="auto" placeholder="${t('nameHint')}" required></label>
      <div class="pair">
        <label class="field"><span>${t('button')}</span><input name="label" maxlength="14" dir="auto" placeholder="${t('buttonHint')}"></label>
        <label class="field"><span>${t('opens')}</span><input name="url" inputmode="url" dir="ltr" placeholder="https://"></label>
      </div>
      <p class="error" role="alert"></p>
      <button class="publish" disabled><i>${icon.logo}</i>${t('publish')}</button>
      <a class="privacy" href="https://github.com/minglelabs/mini-app-heaven/blob/main/PRIVACY.md" target="_blank" rel="noopener">${t('privacy')}</a>
    </form>`
  document.body.append(el)
  const before = bar('#fff6e6', '#1b1713')
  requestAnimationFrame(() => el.classList.add('open'))

  const form = el.querySelector('form')
  const drop = el.querySelector('.drop')
  const error = el.querySelector('.error')
  const publish = el.querySelector('.publish')
  let app = null

  const close = () => {
    el.classList.remove('open')
    bar(...before)
    removeEventListener('message', onReady)
    setTimeout(() => el.remove(), 420)
  }
  const onReady = (e) => {
    const f = drop.querySelector('iframe')
    if (e.source === f?.contentWindow && e.data?.type === 'ready') f.contentWindow.postMessage({ heaven: 1, type: 'enter' }, '*')
  }
  addEventListener('message', onReady)

  const take = async (file) => {
    error.textContent = ''
    if (!file) return
    if (!/\.html?$/i.test(file.name)) return (error.textContent = t('badType'))
    if (file.size > MAX) return (error.textContent = t('badSize'))
    const html = await file.text()
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const color = doc.querySelector('meta[name=theme-color]')?.content
    app = { html, color: /^#[0-9a-f]{6}$/i.test(color ?? '') ? color : '#ff5a1f' }
    form.title.value ||= doc.title.slice(0, 32)

    const frame = document.createElement('iframe')
    frame.setAttribute('sandbox', 'allow-scripts')
    frame.name = `heaven:${lang}`
    frame.srcdoc = withSdk(html)
    drop.classList.add('live')
    drop.querySelector('iframe')?.remove()
    drop.append(frame)
    drop.style.setProperty('--c', app.color)
    publish.disabled = false
  }
  drop.querySelector('input').onchange = (e) => take(e.target.files[0])
  drop.ondragover = (e) => e.preventDefault()
  drop.ondrop = (e) => { e.preventDefault(); take(e.dataTransfer.files[0]) }
  el.querySelector('.close').onclick = close

  form.onsubmit = async (e) => {
    e.preventDefault()
    const raw = form.url.value.trim()
    const url = raw ? safeUrl(/^https?:/i.test(raw) ? raw : `https://${raw}`) : null
    if (raw && !url) return (error.textContent = t('badLink'))
    app = {
      ...app,
      id: `my-${Date.now()}`,
      title: form.title.value.trim(),
      mine: true,
      ink: isLight(app.color) ? '#1b1713' : '#ffffff',
      link: url ? { label: form.label.value.trim() || t('open'), url } : null,
    }
    await addMyApp(app)
    close()
    onPublish(app)
  }
}

const isLight = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return r * 0.299 + g * 0.587 + b * 0.114 > 150
}
