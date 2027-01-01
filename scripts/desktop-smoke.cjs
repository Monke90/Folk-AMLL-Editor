// Desktop smoke test (manual workflow runs on Windows): connects to the installed app's web view
// through WebView2's remote debugging port and reports what the page sees, as workflow notices.
const { chromium } = require('playwright-core')

const notice = (title, data) =>
  console.log(`::notice title=${title}::${JSON.stringify(data).replace(/\r?\n/g, ' ')}`)

;(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222')
  // The window can still be starting when the debugging port opens: wait up to 30 s for it
  const context = browser.contexts()[0]
  const appPage = () => context.pages().find((p) => !p.url().startsWith('devtools'))
  let page = appPage()
  for (let i = 0; !page && i < 30; i++) {
    await new Promise((r) => setTimeout(r, 1000))
    page = appPage()
  }
  if (!page) throw new Error('the app window never appeared')
  await page.waitForLoadState('load')
  await page.waitForTimeout(4000)
  const info = await page.evaluate(async () => {
    let headers = {}
    try {
      headers = Object.fromEntries((await fetch(location.href, { cache: 'no-store' })).headers)
    } catch (e) {
      headers = { error: String(e) }
    }
    return {
      href: location.href,
      crossOriginIsolated: self.crossOriginIsolated,
      isSecureContext: self.isSecureContext,
      sharedArrayBuffer: typeof SharedArrayBuffer,
      userAgent: navigator.userAgent,
      headers,
    }
  })
  notice('desktop-page', info)
  await page.screenshot({ path: 'installer-shots/9-app.png' })

  // The spectrogram: load a generated song, turn it on, and report what happens
  const logs = []
  // Report whatever is known if a step hangs, rather than holding the job
  const watchdog = setTimeout(() => {
    notice('desktop-spectrogram', { view: 'timed out', logs: logs.slice(-40) })
    process.exit(1)
  }, 120_000)
  const step = (name) => logs.push(`step: ${name}`)
  page.setDefaultTimeout(20_000)
  // A "leave this page?" question would hold the reload forever
  page.on('dialog', (d) => {
    logs.push(`dialog: ${d.type()} ${d.message()}`.slice(0, 200))
    void d.accept()
  })
  const keep = (where) => (m) => logs.push(`${where} ${m.type()}: ${m.text()}`.slice(0, 300))
  page.on('console', keep('page'))
  page.on('pageerror', (e) => logs.push(`page error: ${e.message}`.slice(0, 300)))
  page.on('worker', (w) => {
    logs.push(`worker started: ${w.url()}`)
    w.on('console', keep('worker'))
  })
  await page.evaluate(() => {
    localStorage.setItem('folk-smoke', '1')
    // The heat-map view, which needs the tile renderer (the bars view draws without it)
    const raw = JSON.parse(localStorage.getItem('amll_editor:preference') || 'null')
    const pref = raw && raw.data ? raw : { prefVersion: 1, data: {} }
    pref.data.spectrogramStyle = 'spectrogram'
    localStorage.setItem('amll_editor:preference', JSON.stringify(pref))
  })
  step('reload')
  await page.reload({ timeout: 30_000 }).catch((e) => logs.push(`reload: ${e.message}`))
  step('mount')
  await page.waitForTimeout(4000)
  const mounted = await page.evaluate(async () => {
    const rate = 44100
    const n = rate * 8
    const buf = new ArrayBuffer(44 + n * 2)
    const v = new DataView(buf)
    const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
    str(0, 'RIFF')
    v.setUint32(4, 36 + n * 2, true)
    str(8, 'WAVE')
    str(12, 'fmt ')
    v.setUint32(16, 16, true)
    v.setUint16(20, 1, true)
    v.setUint16(22, 1, true)
    v.setUint32(24, rate, true)
    v.setUint32(28, rate * 2, true)
    v.setUint16(32, 2, true)
    v.setUint16(34, 16, true)
    str(36, 'data')
    v.setUint32(40, n * 2, true)
    for (let i = 0; i < n; i++) {
      const t = i / rate
      const s =
        Math.sin(2 * Math.PI * (220 + 200 * Math.sin(t)) * t) * 0.5 + (Math.random() - 0.5) * 0.1
      v.setInt16(44 + i * 2, s * 32767, true)
    }
    const engine = window.__folkSmoke && window.__folkSmoke.audioEngine
    if (!engine || typeof engine.mount !== 'function') return 'no smoke hook'
    try {
      engine.mount(new File([buf], 'smoke.wav', { type: 'audio/wav' }))
    } catch (e) {
      return `failed: ${e && e.message ? e.message : e}`
    }
    return 'ok'
  })
  logs.push(`mount: ${mounted}`)
  await page.waitForTimeout(3000)
  step('button')
  const button = page.locator('button:has(.mdi-chart-box-outline)')
  logs.push(`button disabled: ${await button.isDisabled().catch((e) => String(e))}`)
  await button.click({ timeout: 5000 }).catch((e) => logs.push(`click failed: ${e.message}`))
  await page.waitForTimeout(10000)
  const view = await page.evaluate(() => {
    const el = document.querySelector('.spectrogram-view')
    if (!el) return { present: false }
    const r = el.getBoundingClientRect()
    return {
      present: true,
      box: [r.x, r.y, r.width, r.height].map(Math.round),
      canvases: el.querySelectorAll('canvas').length,
      // Canvases with lit pixels: tiles that were really drawn
      drawn: [...el.querySelectorAll('canvas')].filter((c) => {
        const x = c.width && c.height && c.getContext('2d')
        if (!x) return false
        const d = x.getImageData(0, 0, c.width, c.height).data
        let lit = 0
        for (let i = 0; i < d.length; i += 4 * 97) if (d[i] + d[i + 1] + d[i + 2] > 60) lit++
        return lit > 20
      }).length,
      renderer: window.__folkSpectrogram ? window.__folkSpectrogram.value : 'unknown',
      text: el.innerText.slice(0, 200),
    }
  })
  clearTimeout(watchdog)
  notice('desktop-spectrogram', { view, logs: logs.slice(-40) })
  await page
    .screenshot({ path: 'installer-shots/10-spectrogram.png', timeout: 15_000 })
    .catch(() => {})
  await page.evaluate(() => localStorage.removeItem('folk-smoke'))
  await browser.close()
})().catch((e) => {
  notice('desktop-error', { message: String(e && e.stack ? e.stack : e) })
  // Leave now: the watchdog and the open connection would hold the job for two minutes
  process.exit(1)
})
