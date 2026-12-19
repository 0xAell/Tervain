import { setup } from './browser.mjs'
import { readFile } from 'node:fs/promises'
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
  await page.keyboard.press('Escape')
  await page.locator('[data-act="export"]').waitFor()
  await shot('offline-export')
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="export"]')])
  // Read the actual downloaded bytes. Playwright removes the temporary
  // file with its context and the destination should work without either.
  const file = {
    name: download.suggestedFilename(),
    mimeType: 'application/json',
    buffer: await readFile(await download.path()),
  }
  assert.match(download.suggestedFilename(), /Tervain-The-Tidebound-Day-1\.json/)
  await page.close()
  const reopened = await context.newPage()
  reopened.on('pageerror', (e) => errors.push(e.message))
  reopened.setDefaultTimeout(120000)
  await reopened.goto(url.href)
  await reopened.click('#title [data-act=continue]')
  await reopened.locator('#hud .prompt', { hasText: 'Teodor' }).waitFor()
  await context.close()
  console.log('PASS offline file, fonts, credits, harbour conversation, F5 and Continue')
  // Keep only one game running at a time. The second player must be able
  // to start from an empty profile, even on a software rendering device.
  const other = await browser.newContext({ offline: true, viewport: { width: 1024, height: 690 } })
  other.on('request', (req) => {
    if (/^https?:/.test(req.url())) requests.push(req.url())
  })
  const reader = await other.newPage()
  reader.on('pageerror', (e) => errors.push(e.message))
  reader.setDefaultTimeout(120000)
  await reader.goto(url.href)
  await reader
    .locator('#open-journey:visible')
    .or(reader.locator('#title .status', { hasText: 'Could not start' }))
    .waitFor()
  assert.ok(
    await reader.locator('#open-journey').isVisible(),
    await reader.locator('#title .status').innerText(),
  )
  const saved = () => reader.evaluate(() => localStorage.getItem('tervain.tidebound.save'))
  assert.equal(await saved(), null)
  await reader.setInputFiles('#journey-file', {
    name: 'incomplete.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await reader.locator('#title .status', { hasText: 'Nothing has changed' }).waitFor()
  assert.equal(await saved(), null)
  const choose = async () => {
    const [chooser] = await Promise.all([reader.waitForEvent('filechooser'), reader.click('#open-journey')])
    await chooser.setFiles(file)
    await reader.locator('#journey .entry', { hasText: 'Wellcross' }).waitFor()
  }
  await choose()
  await reader.click('#journey .cancel')
  assert.equal(await saved(), null)
  await choose()
  await reader.click('#journey .accept')
  await reader.locator('#hud .prompt', { hasText: 'Teodor' }).waitFor()
  assert.ok(JSON.parse(await saved()).seen.intro)
  await other.close()
  console.log('PASS portable journey across browser profiles, incomplete file, cancel and confirm')
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  console.log('PASS all three offline sessions made no external requests')
} finally {
  await browser.close()
}
