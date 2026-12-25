import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { setup } from './browser.mjs'
const url = new URL('../dist/Tervain-The-Tidebound.html', import.meta.url)
const { browser, page, errors, shot } = await setup(url.href)
const reel = (id) => page.locator('[data-reel="' + id + '"]')
try {
  await page.context().setOffline(true)
  page.setDefaultTimeout(30000)
  page.on('pageerror', (e) => console.error(e))
  await page.goto(url.href)
  await page.getByRole('link', { name: 'Scene studio' }).click()
  await reel('actor').waitFor()
  await page.waitForFunction(() => document.querySelector('[data-reel=track]').children.length === 5)
  await page.evaluate(() => document.fonts.ready)
  await shot('tide-take')
  await reel('results').click()
  const wages = () => reel('branches').locator('td:nth-child(2)').allTextContents()
  assert.deepEqual(await wages(), ['0', '56', '168'])
  await shot('tide-ledger')
  await reel('shift').selectOption('both')
  assert.deepEqual(await wages(), ['168', '168', '168'])
  await page.keyboard.press('Escape')
  assert.equal(await reel('actor').inputValue(), 'odo_fenn')
  await reel('track').getByRole('button').nth(2).click()
  assert.equal(await reel('actor').inputValue(), 'hanne_lusk')
  await reel('insert').click()
  await reel('earlier').click()
  await shot('tide-miller')
  const plain = '<i>Water & iron</i>'
  await reel('line').fill(plain)
  await page.getByLabel('Brow lift').press('End')
  assert.equal(await reel('caption').innerText(), plain)
  await reel('still').check()
  await shot('tide-hanne')
  const event = page.waitForEvent('download')
  await reel('save').click()
  const bytes = await readFile(await (await event).path())
  const take = JSON.parse(bytes)
  assert.equal(take.cues.length, 6)
  assert.equal(take.cues[2].brows, 1)
  assert.equal(take.cues[2].line, plain)
  await reel('reset').click()
  await reel('file').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await page.getByText(/Choose a Tidebound take/).waitFor()
  assert.equal(await reel('track').getByRole('button').count(), 5)
  await reel('file').setInputFiles({ name: 'valid.json', mimeType: 'application/json', buffer: bytes })
  await page.getByText(/Scene loaded locally/).waitFor()
  await reel('play').click()
  await page.waitForFunction(() => document.querySelector('[data-reel=scrub]').valueAsNumber > 0)
  await reel('play').click()
  await reel('scrub').press('End')
  assert.equal(await reel('track').getByRole('button').last().getAttribute('aria-current'), 'true')
  await reel('remove').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await reel('reset').click()
  await reel('actor').selectOption('iselde_varr')
  await reel('reset').click()
  await page.evaluate(() => (document.querySelector('#director').scrollTop = 0))
  await shot('tide-phone')
  assert.equal(await page.evaluate(() => document.querySelector('#director').scrollWidth), 390)
  assert.deepEqual(
    await page.evaluate(() => Object.keys(localStorage).filter((k) => !k.endsWith('prefs'))),
    [],
  )
  assert.deepEqual(errors, [])
  console.log(
    'PASS offline actor, step, edit, export, invalid and valid imports, playback, mobile and save isolation',
  )
} finally {
  await browser.close()
}
