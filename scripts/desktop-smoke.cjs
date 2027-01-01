// Desktop smoke test (manual workflow runs on Windows): connects to the installed app's web view
// through WebView2's remote debugging port and reports what the page sees, as workflow notices.
const { chromium } = require('playwright-core')

const notice = (title, data) =>
  console.log(`::notice title=${title}::${JSON.stringify(data).replace(/\r?\n/g, ' ')}`)

;(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222')
  const page = browser
    .contexts()[0]
    .pages()
    .find((p) => !p.url().startsWith('devtools'))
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
  await browser.close()
})().catch((e) => {
  notice('desktop-error', { message: String(e && e.stack ? e.stack : e) })
  process.exitCode = 1
})
