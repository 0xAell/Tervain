// Only walking between stations is shortened. Solve each real optical
// plate, ring the keeper, take the watch home and check the resulting save.
import assert from 'node:assert/strict'
import { setup } from './browser.mjs'
import { advice, solve } from '../src/sim/signals.js'

const { browser, page, errors, shot, until, review } = await setup()
const press = (k) => page.keyboard.press(k)
const topic = (s) => page.locator('#dialogue .topics li', { hasText: s }).first().click({ timeout: 20000 })
const desk = page.locator('dialog.lamp-desk')
const prompt = page.locator('#hud .prompt')
async function visit(id, name) {
  await page.evaluate((id) => {
    const a = window.__accord
    const p = a.world.lampById[id] || a.world.siteById[id]
    const x = p.x + 2.5 * Math.sin(p.yaw),
      z = p.z + 2.5 * Math.cos(p.yaw)
    a.approach(x, z, p.y, p.yaw)
    a.look(p.yaw, -0.14, 7)
  }, id)
  await prompt.waitFor({ timeout: 20000 })
  for (let i = 0; i < 7; i++) {
    await page.waitForTimeout(160)
    if ((await prompt.innerText()).includes(name)) {
      await press('e')
      return
    }
    await press('Tab')
  }
  throw Error('No prompt for ' + name + ' at ' + id + ' · ' + (await prompt.textContent()))
}

try {
  await page.goto(review.href)
  await until(() => window.__accord?.ready)
  await page.click('#title [data-act=new]')
  await until(() => window.__accord.state().running)
  await page.evaluate(() => window.__accord.skipCine())
  const lines = await page.evaluate(() => window.__accord.world.watches)
  const wages = await page.evaluate(() => window.__accord.game.p.coin)
  await press('r')
  await page.click('[data-road="page"][data-id="lights"]')
  assert.equal(await page.locator('.watch-page').count(), 6)
  await shot('six-watches')
  await page.click('[data-road=pin][data-id="lamp:rillmarch:0"]')
  await until(() => window.__accord.game.s.post.focus === 'lamp:rillmarch:0')
  for (const [n, line] of lines.entries()) {
    for (const [i, lamp] of line.lamps.entries()) {
      await visit(lamp.id, lamp.name)
      await desk.waitFor({ timeout: 16000 })
      assert.equal(await desk.locator('h2').innerText(), lamp.name)
      let mask = lamp.glass.initial
      if (!n && !i) {
        await press('e')
        assert.ok(await desk.isVisible())
        await press('Escape')
        assert.ok(await desk.isHidden())
        await press('e')
        await desk.waitFor({ timeout: 16000 })
        await press('h')
        assert.equal(await desk.locator('.indicated').count(), 1)
        await shot('first-light')
      }
      if (!n && i === 2) {
        for (const [width, height] of [
          [320, 620],
          [710, 450],
          [960, 540],
          [1200, 760],
        ]) {
          await page.setViewportSize({ width, height })
          assert.ok(await desk.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
          await shot('desk-' + width)
        }
      }
      const result = solve(lamp.glass)
      while (mask !== result) {
        const j = advice(lamp.glass, mask)
        if ((i + n) % 2 === 1) await desk.locator('[data-mirror="' + j + '"]').click()
        else await press(String(j + 1))
        mask ^= 1 << j
      }
      const send = desk.locator('[data-light]')
      assert.ok(await send.isEnabled())
      if (!n && i === 2) await shot('return-ray')
      if (i === 1) await send.click()
      else await press('e')
      await until((k) => window.__accord.game.s.flags[k], lamp.id)
      assert.ok(await desk.isHidden())
      if (i < 2) {
        await topic('Mark ')
        assert.equal(await page.evaluate(() => window.__accord.game.s.post.focus), line.lamps[i + 1].id)
      }
    }
    await page.waitForTimeout(1200)
    await shot('watch-home-' + line.realm)
    await topic('with the watch')
    await until((home) => window.__accord.state().town === home, line.home)
    await page.evaluate(() => window.__accord.skipCine())
    await visit('post:' + line.home, 'post & freight')
    await topic('Collect watch pay')
    if (!n) await shot('pass-or-pay')
    const choose = n % 2 === 0 ? 'cart' : 'purse'
    await topic(choose === 'cart' ? 'Choose free' : 'Take 48')
    await until((key) => window.__accord.game.s.flags[key], 'watch:' + line.realm + ':' + choose)
    await press('Escape')
    console.log('PASS', line.name, '· three lamps, watch return,', choose)
  }
  const total = () =>
    page.evaluate(() => Object.keys(window.__accord.game.s.flags).filter((k) => k.startsWith('lamp:')).length)
  assert.equal(await total(), 18)
  assert.equal(await page.evaluate(() => window.__accord.game.p.coin), wages + 3 * 48)
  await press('F5')
  await page.reload()
  await until(() => window.__accord?.ready)
  await page.click('#title [data-act=continue]')
  await until(() => window.__accord.state().running)
  assert.equal(await total(), 18)
  await press('r')
  await page.click('[data-road="page"][data-id="lights"]')
  await shot('six-watches-complete')
  assert.equal(await page.locator('.watch-page button').count(), 0)
  assert.deepEqual(errors, [])
  console.log('PASS 18 saved lights · 3 local cart passes · 144 coin · no page errors')
} catch (e) {
  console.error('Errors', errors.slice(0, 2), await prompt.textContent())
  await shot('failure')
  throw e
} finally {
  await browser.close()
}
