// No warps between the first two conversations. After that, survey each
// shift from the same square using the review clock and camera.
import { setup } from './browser.mjs'
import assert from 'node:assert/strict'
const { browser, page, errors, shot, state, until, review } = await setup()
const keys = page.keyboard
const prompt = () =>
  page.evaluate(() => document.querySelector('#hud .prompt:not([hidden])')?.textContent || '')
async function speak(name) {
  for (let i = 0; i < 9; i++) {
    if ((await prompt()).includes(name)) break
    await keys.press('Tab')
    await page.waitForTimeout(170)
  }
  assert.ok((await prompt()).includes(name), 'Expected ' + name + ', found ' + (await prompt()))
  await keys.press('e')
  await page.locator('#dialogue .speaker b', { hasText: name }).waitFor({ timeout: 8000 })
}
try {
  await page.goto(review.href)
  await until(() => window.__accord?.ready)
  await page.click('#title [data-act=new]')
  await until(() => window.__accord.state().running)
  await keys.press('Escape')
  await page.waitForTimeout(450)
  await speak('Teodor')
  await keys.press('Escape')
  await keys.down('Shift')
  await keys.down('w')
  await page.waitForFunction(() => window.__accord.game.p.x < -5989, null, { timeout: 145000, polling: 'raf' })
  await keys.down('d')
  await page.waitForFunction(() => window.__accord.game.p.z < 814.4, null, { timeout: 21000, polling: 'raf' })
  await keys.up('d')
  await keys.up('w')
  await keys.up('Shift')
  await page.waitForTimeout(500)
  await shot('steps')
  await speak('Iselde Varr')
  await shot('iselde')
  await keys.press('Escape')
  console.log('PASS walked uphill from Teodor to Iselde by keyboard')
  for (const [name, hour] of [
    ['day', 10],
    ['night', 22.4],
  ]) {
    const person = await page.evaluate(async (h) => {
      const a = window.__accord
      a.place('wellcross', 'plaza', -1.8, 0.29, 6)
      a.setHour(h)
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
      const p = a.game.p,
        w = a.world
      const list = a.neighbours.filter((n) => n.speed === 0 && n.night === h > 20)
      const view = (n) => {
        const yaw = Math.atan2(p.x - n.x, p.z - n.z)
        const x = n.x + 2.5 * Math.sin(yaw),
          z = n.z + 2.5 * Math.cos(yaw)
        const r = w.resolve(x, z, 0.4)
        return { ...n, yaw, px: x, pz: z, clear: Math.hypot(x - r.x, z - r.z) < 0.02 }
      }
      return list
        .map(view)
        .filter((n) => n.clear)
        .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]
    }, hour)
    assert.ok(person, 'Need a local on the ' + name + ' shift')
    await page.evaluate((n) => window.__accord.approach(n.px, n.pz, n.y, n.yaw), person)
    await page.waitForTimeout(540)
    await shot(name)
    await speak(person.name)
    await keys.press('2')
    await page.locator('#dialogue .line', { hasText: 'coins' }).waitFor({ timeout: 5000 })
    await shot(name + '-reply')
    await keys.press('Space')
    await page.locator('#dialogue .topics li', { hasText: 'on my compass' }).click({ timeout: 5000 })
    assert.equal(await page.evaluate(() => window.__accord.game.s.post.focus), 'post:wellcross')
    console.log('PASS', name, person.name, person.title, 'gave live prices and a working post pin')
  }
  assert.deepEqual(errors, [])
} catch (e) {
  await shot('failure').catch(() => {})
  console.error(await state().catch(() => null), errors, await prompt().catch(() => null))
  throw e
} finally {
  await browser.close()
}
