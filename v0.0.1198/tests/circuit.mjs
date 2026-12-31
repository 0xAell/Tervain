// Start directly on a flying course. A practice circuit never starts a campaign.
import assert from 'node:assert/strict'
import { setup } from './browser.mjs'
const { browser, page, errors, shot, review } = await setup(
  new URL('../dist/Tervain-The-Tidebound.html', import.meta.url).href,
)
try {
  await page.context().setOffline(true)
  await page.addInitScript(() => {
    const writes = (window.saveWrites = [])
    for (const key of ['setItem', 'removeItem', 'clear']) {
      const original = Storage.prototype[key]
      Storage.prototype[key] = function (...args) {
        if (args[0] !== 'tervain.tidebound.prefs') writes.push(String(args[0]))
        return original.apply(this, args)
      }
    }
  })
  review.searchParams.set('flight', 'wellcross')
  await page.goto(review.href)
  const heading = page.locator('#windwatch h2')
  await heading.waitFor({ timeout: 12000 })
  assert.equal(await heading.innerText(), 'Wellcross')
  const found = new Set()
  const button = page.locator('#windwatch [data-course]')
  for (let i = 0; i < 7; i++) {
    const name = await heading.innerText()
    found.add(name)
    assert.equal(await page.locator('#windwatch').count(), 1)
    assert.match(await page.locator('#windwatch header small').innerText(), new RegExp(i + 1 + ' / 7'))
    if (i === 1) await page.setViewportSize({ width: 390, height: 844 })
    if (i === 2) await page.setViewportSize({ width: 1200, height: 760 })
    if (i === 3) await page.emulateMedia({ reducedMotion: 'reduce' })
    if (i === 4) await page.emulateMedia({ reducedMotion: 'no-preference' })
    if (i === 0) {
      await page.waitForFunction(() => window.__accord.kite?.tick > 28)
      await shot('circuit-launch')
      await page.keyboard.press('r')
      await page.waitForFunction(() => window.__accord.kite?.tick < 25)
    }
    if (i === 1) {
      const b = await page.locator('#windwatch [data-trim]').boundingBox()
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
      await page.mouse.down()
    } else await page.keyboard.down('Space')
    await button.waitFor({ timeout: 43000 })
    if (i === 1) await page.mouse.up()
    else await page.keyboard.up('Space')
    assert.equal(await page.evaluate(() => window.__accord.kite.index), 3)
    if (i === 3) assert.equal(await page.locator('#windwatch [data-view]').isDisabled(), true)
    if (i === 1 || i === 6) await shot('circuit-finish-' + i)
    assert.deepEqual(await page.evaluate(() => window.saveWrites), [])
    if (i === 6) assert.match(await button.innerText(), /circuit/i)
    if (i === 2) await page.keyboard.press('1')
    else await button.click()
    await page.waitForFunction((old) => document.querySelector('#windwatch h2')?.innerText !== old, name)
  }
  assert.equal(found.size, 7)
  assert.equal(await heading.innerText(), 'Wellcross')
  await page.keyboard.press('Escape')
  await page.locator('#title [data-act="new"]').waitFor()
  assert.equal(new URL(page.url()).searchParams.has('flight'), false)
  assert.deepEqual(errors, [])
  console.log(
    'Completed 21 signals across seven harbours. A second circuit opened and returned to title without a save.',
  )
} finally {
  await browser.close()
}
