// One isolated, loopback-only browser profile for a production playtest.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

export async function setup(url = process.argv[2]) {
  if (!url) throw new Error('Provide the URL of the built edition as the first argument')
  const out = process.env.CAPTURES
  if (out) await mkdir(out, { recursive: true })
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME || undefined,
    args: [
      '--mute-audio',
      ...(process.platform === 'darwin'
        ? ['--enable-gpu', '--use-gl=angle', '--use-angle=metal']
        : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']),
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
    ],
  })
  const errors = []
  const context = await browser.newContext({ viewport: { width: 1200, height: 760 } })
  const page = await context.newPage()
  page.setDefaultTimeout(120000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url() + ': ' + r.status())
  })
  // The software renderer is slow; the lowest picture setting keeps the test brisk.
  await page.addInitScript(() =>
    localStorage.setItem('tervain.tidebound.prefs', JSON.stringify({ quality: 'low' })),
  )
  const shot = async (name) => {
    if (out) await page.screenshot({ path: `${out}/${name}.jpg`, quality: 88 })
  }
  const state = () => page.evaluate(() => window.__accord.state())
  const until = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 120000, polling: 250 })

  const review = new URL(url)
  review.searchParams.set('review', '1')
  return { browser, page, errors, shot, state, until, review }
}
