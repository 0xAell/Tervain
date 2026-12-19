import { setup } from './browser.mjs'
import assert from 'node:assert/strict'

// A stock player should be able to double-click a single file and return
// to a save with no server, external scripts, review mode or Internet.
const url = new URL('../dist/Tervain-The-Tidebound.html', import.meta.url)
const { browser, page, errors, shot } = await setup(url.href)
const requests = []
try {
  const context = page.context()
  context.on('request', (req) => {
    if (/^https?:/.test(req.url())) requests.push(req.url())
  })
  await context.setOffline(true)
  await page.goto(url.href)
  await page.locator('#title [data-act=new]').waitFor()
  assert.equal(await page.evaluate(() => Boolean(window.__accord)), false)
  await page.evaluate(() => document.fonts.ready)
  assert.ok(await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').length >= 2))
  const [notice] = await Promise.all([context.waitForEvent('page'), page.click('#offline-credits')])
  await notice.getByText('PolyForm Noncommercial License', { exact: false }).first().waitFor()
  assert.match(await notice.locator('body').innerText(), /Nunito Sans/)
  await notice.close()
  await page.click('#title [data-act=new]')
  await page.locator('#letterbox:not([hidden])').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('#hud .prompt', { hasText: 'Teodor' }).waitFor()
  await page.keyboard.press('e')
  await page.locator('#dialogue .speaker b', { hasText: 'Teodor' }).waitFor()
  await shot('offline-quay')
  await page.keyboard.press('Escape')
  await page.keyboard.press('F5')
  await page.waitForFunction(() => localStorage.getItem('tervain.tidebound.save'))
  await page.close()
  const reopened = await context.newPage()
  reopened.on('pageerror', (e) => errors.push(e.message))
  reopened.setDefaultTimeout(120000)
  await reopened.goto(url.href)
  await reopened.click('#title [data-act=continue]')
  await reopened.locator('#hud .prompt', { hasText: 'Teodor' }).waitFor()
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  console.log(
    'PASS offline file, fonts, credits, harbour conversation, F5 and Continue without external requests',
  )
} finally {
  await browser.close()
}
