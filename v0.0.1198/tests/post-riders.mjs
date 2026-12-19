// Scout a party on each shore and use the actual journal, post and dialogue.
// This test supplies the main quest outcomes so any chapter can be visited
// without a 30-minute crossing. The long road test plays those quests in order.
import assert from 'node:assert/strict'
import { setup } from './browser.mjs'
import { LETTERS } from '../src/data/letters.js'

const { browser, page, errors, shot, until, review } = await setup()
const press = (k) => page.keyboard.press(k)
const topic = (s) => page.locator('#dialogue .topics li', { hasText: s }).first().click({ timeout: 20000 })
const prompt = page.locator('#hud .prompt')
const journal = async () => {
  await press('r')
  const button = page.locator('[data-road="page"][data-id="letters"]')
  await button.waitFor({ timeout: 18000 })
  if (await button.isEnabled()) await button.click()
}
const visit = async (id) => {
  const who = await page.evaluate((id) => {
    const a = window.__accord,
      W = a.world
    const c = W.courierById[id] || W.siteById[id]
    const yaw = c.yaw,
      dist = c.kind === 'courier' ? 4.05 : 2.49
    const x = c.x + Math.sin(yaw) * dist,
      z = c.z + Math.cos(yaw) * dist
    a.game.s.seen['arrive:' + c.realm] = true
    a.approach(x, z, W.groundAt(x, z), yaw)
    a.look(yaw, 0.03, 4.38)
    return c.name
  }, id)
  await prompt.waitFor({ timeout: 20000 })
  for (let i = 0; i < 7; i++) {
    await page.waitForTimeout(120)
    if ((await prompt.innerText()).includes(who)) {
      await press('e')
      await page.locator('#dialogue').waitFor({ timeout: 8000 })
      return
    }
    await press('Tab')
  }
  throw Error('No prompt for ' + who + ' at ' + id + ' · ' + (await prompt.textContent()))
}

try {
  await page.goto(review.href)
  await until(() => window.__accord?.ready)
  await page.click('#title [data-act=new]')
  await until(() => window.__accord.state().running)
  await page.evaluate(() => window.__accord.skipCine())
  await journal()
  assert.equal(await page.locator('.winter-letter.unsent').count(), 6)
  await shot('empty-satchel')
  await press('Escape')
  await page.evaluate((entries) => {
    const a = window.__accord
    for (const l of entries) {
      a.game.s.quests[l.quest] = {
        state: 'done',
        step: a.world.quests[l.quest].steps.length,
        count: 0,
        used: [],
      }
      a.game.s.flags[Object.keys(l.acts)[0]] = true
    }
  }, Object.values(LETTERS))
  const names = Object.keys(LETTERS)
  page.on('pageerror', (e) => console.error(e.stack))
  for (const [i, realm] of names.entries()) {
    await journal()
    assert.equal(await page.locator('.winter-letter').count(), 6)
    if (i === 0) await shot('six-letters')
    const pick = page.locator('[data-road=pin][data-id^="mail:"]').first()
    const id = await pick.getAttribute('data-id')
    console.log('Following', realm, id)
    await pick.click({ timeout: 17000 })
    assert.equal(await page.evaluate(() => window.__accord.game.s.post.focus), id)
    const point = await page.evaluate(() => window.__accord.game.s.waypoint)
    await page.waitForTimeout(550)
    const tracked = await page.evaluate(() => window.__accord.game.s.waypoint)
    if (i === 0) assert.ok(Math.hypot(point.x - tracked.x, point.z - tracked.z) > 0.02)
    // First move within the route's culling distance, then present ourselves
    // ahead of the party once its exact lane, grade and heading are known.
    await page.evaluate((id) => {
      const a = window.__accord,
        c = a.world.courierById[id]
      a.game.s.seen['arrive:' + c.realm] = true
      a.approach(c.x, c.z, a.world.groundAt(c.x, c.z), 0)
      a.look(0, 0.02, 6.5)
    }, id)
    await page.waitForFunction((id) => window.__accord.world.courierById[id].time != null, id, {
      timeout: 15000,
    })
    await page.waitForTimeout(330)
    await visit(id)
    await page.waitForTimeout(490)
    await shot(realm + '-mail')
    console.log('Hailed', realm, id)
    if (i % 2) {
      await topic('Take your leave')
      const home = 'post:' + Object.values(LETTERS[realm].acts)[0][0]
      await visit(home)
      await topic('Deliver the letter')
      await topic('Hand it over')
    } else {
      await topic('Entrust the letter')
      await topic('Give it to the bellhart post')
    }
    await until((r) => !!window.__accord.game.s.post.letters[r], realm)
    assert.equal(
      await page.evaluate((r) => window.__accord.game.s.post.letters[r], realm),
      i % 2 ? 'hand' : 'relay',
    )
    assert.equal(await page.evaluate(() => window.__accord.game.s.waypoint), null)
    await shot(realm + '-thanks')
    await topic('Take your leave')
  }
  await journal()
  assert.equal(await page.locator('.letter-from').count(), 6)
  await shot('letters-done')
  await press('Escape')
  await press('F5')
  await page.reload()
  await until(() => window.__accord?.ready)
  await page.click('#title [data-act=continue]')
  await until(() => window.__accord.state().running)
  assert.equal(await page.evaluate(() => Object.keys(window.__accord.game.s.post.letters).length), 6)
  assert.deepEqual(errors, [])
  console.log(
    'PASS Six moving couriers, three relay deliveries, three hand deliveries, six replies and a reloaded post.',
  )
} catch (err) {
  console.error(errors.slice(0, 2), await prompt.textContent())
  await shot('failure')
  throw err
} finally {
  await browser.close()
}
