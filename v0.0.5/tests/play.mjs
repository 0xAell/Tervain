// Plays the built edition in a real browser: title, first conversation, the chart's realm hover and town panel,
// a test teleport, a sky-barge passage with rest until landfall, and a save restored after reload.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const url = process.argv[2]
if (!url) throw new Error('Provide the URL of the built edition as the first argument')
const out = process.env.CAPTURES
if (out) await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
})
const errors = []
const page = await browser.newPage({ viewport: { width: 1200, height: 760 } })
page.setDefaultTimeout(120000)
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url() + ': ' + r.status())
})
// The software renderer is slow; the lowest picture setting keeps the test brisk.
await page.addInitScript(() => localStorage.setItem('tervain.accord.prefs', JSON.stringify({ quality: 'low' })))
const shot = async (name) => {
  if (out) await page.screenshot({ path: `${out}/${name}.jpg`, quality: 88 })
}
const state = () => page.evaluate(() => window.__accord.state())
const until = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 120000, polling: 250 })
const fits = async (selector) => {
  const ok = await page.locator(selector).evaluateAll((els) =>
    els.every((el) => {
      const r = el.getBoundingClientRect()
      return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1
    }),
  )
  assert.ok(ok, selector + ' should fit in the viewport')
}

try {
  await page.goto(url, { waitUntil: 'load' })
  await until(() => window.__accord?.ready)
  await page.locator('#title [data-act=new]').waitFor()
  await shot('title')
  await page.click('#title [data-act=new]')
  await until(() => window.__accord.state().running)
  await page.evaluate(() => window.__accord.skipCine())
  let s = await state()
  assert.equal(s.town, 'wellcross', 'the chronicle starts in Wellcross')
  assert.equal(s.quests.main_prologue, 'active:0')
  await shot('quay')

  // The harbourmaster answers from the live timetable.
  await page.evaluate(() => window.__accord.interact())
  await page.locator('#dialogue .speaker b', { hasText: 'Teodor Brine' }).waitFor()
  const topics = await page.locator('#dialogue .topics li').allTextContents()
  const sailing = topics.findIndex((t) => t.includes('next ship'))
  assert.ok(sailing >= 0, 'the harbourmaster knows the sailings')
  await page.keyboard.press(String(sailing + 1))
  await page.locator('#dialogue .line', { hasText: 'leaves in' }).waitFor()
  await shot('talk')
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#dialogue').isHidden())

  // The chart: realm hover, open sea, a town's panel and the test teleport.
  await page.keyboard.press('m')
  await page.locator('#panel section[data-view=chart] canvas').waitFor()
  await fits('#panel')
  const realm = await page.evaluate(() => {
    const R = window.__accord.world.realmById.sunmere
    return window.__accord.chartPoint(R.cx + R.hx * 0.3, R.cz + R.hz * 0.35)
  })
  await page.mouse.move(realm.x, realm.y)
  await page.locator('.chart-tip', { hasText: 'Realm V of VI' }).waitFor()
  await page.locator('.chart-tip', { hasText: 'Chronicle chapter V' }).waitFor()
  await shot('chart-realm')
  const sea = await page.evaluate(() => window.__accord.chartPoint(2600, 4200))
  await page.mouse.move(sea.x, sea.y)
  await page.locator('.chart-tip', { hasText: 'The Sundered Sea' }).waitFor()
  const town = await page.evaluate(() => {
    const t = window.__accord.world.townById.aerie
    return window.__accord.chartPoint(t.x, t.z)
  })
  await page.mouse.move(town.x, town.y)
  await page.mouse.down()
  await page.mouse.up()
  await page.locator('.chart-panel h2', { hasText: 'Aerie' }).waitFor()
  await page.locator('.chart-panel .departures li', { hasText: 'leaves in' }).first().waitFor()
  await fits('.chart-panel')
  await shot('chart-town')
  await page.click('.chart-panel [data-act=chart-teleport]')
  await until(() => window.__accord.state().town === 'aerie')
  assert.ok(await page.locator('#panel').isHidden())
  // First sight of Skyreach plays a short fly-over; Escape skips it, as a player would.
  await until(() => window.__accord.state().cine)
  await page.keyboard.press('Escape')
  await until(() => !window.__accord.state().cine)

  // A sky-barge to Halcyra: wait at the mast, step aboard, rest until landfall.
  await page.evaluate(() => window.__accord.boardNext('sunward'))
  await until(() => !window.__accord.skipping())
  assert.ok(await page.evaluate(() => window.__accord.boardNow('sunward')), 'stepped aboard the barge')
  await shot('barge')
  await page.keyboard.press('t')
  await page.locator('#dialogue .topics li', { hasText: 'Rest until landfall' }).click()
  await until(() => !window.__accord.skipping())
  const landfall = await page.evaluate(() => {
    const g = window.__accord.game
    const ob = g.s.onboard
    return ob && window.__accord.world.vessel(ob.route, g.s.t, {}, ob.ship)
  })
  assert.equal(landfall?.phase, 'docked')
  assert.equal(landfall?.at, 'halcyra')
  await shot('landfall')

  // Save, reload and continue where we were.
  await page.keyboard.press('F5')
  const before = await state()
  await page.reload({ waitUntil: 'load' })
  await until(() => window.__accord?.ready)
  await page.locator('#title [data-act=continue]').waitFor()
  await page.click('#title [data-act=continue]')
  await until(() => window.__accord.state().running)
  const after = await state()
  assert.ok(Math.abs(after.t - before.t) < 5, 'the clock is restored')
  assert.ok(Math.hypot(after.x - before.x, after.z - before.z) < 40, 'the runner is restored aboard')

  for (const tab of ['journal', 'character', 'pack', 'menu']) {
    await page.evaluate((t) => window.__accord.openPanel(t), tab)
    await fits('#panel')
  }
  await shot('journal')

  // A lethal hit aboard must clear the fade and return control on dry land.
  await page.keyboard.press('Escape')
  await until(() => document.querySelector('#panel').hidden)
  const home = await page.evaluate(() => {
    const game = window.__accord.game
    game.hurt(game.p.hp + 1, false)
    return game.p.home
  })
  await until(() => document.querySelector('#hud .fade').classList.contains('on'))
  await until(() => window.__accord.game.p.hp > 0 && !document.querySelector('#hud .fade').classList.contains('on'))
  const recovered = await state()
  assert.equal(recovered.onboard, null)
  assert.equal(recovered.town, home)
  await page.keyboard.press('m')
  await page.locator('#panel section[data-view=chart] canvas').waitFor()
  console.log('PASS Recovery clears the fade, returns the player home and restores input')
  assert.deepEqual(errors, [], 'no errors in the page')
  console.log('PASS The Sundered Accord: quay, harbourmaster, chart hover and teleport, sky-barge passage, save and reload')
} catch (e) {
  await shot('failure').catch(() => {})
  console.error(errors.join('\n'))
  throw e
} finally {
  await browser.close()
}
