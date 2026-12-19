// Plays the built edition in a real browser: title, first conversation, the chart's realm hover and town panel,
// a test-only crossing, a sky-barge passage with rest until landfall, and a save restored after reload.
import assert from 'node:assert/strict'
import { setup } from './browser.mjs'
const { browser, page, errors, shot, state, until, review } = await setup()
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
  await page.goto(review.href, { waitUntil: 'load' })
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

  // Only the long approaches are placed by the test. All interactions,
  // freight, hiring, chart pins and the cart use the production controls.
  const press = (key) => page.keyboard.press(key)
  const reply = (text) =>
    page.locator('#dialogue .topics li', { hasText: text }).first().click({ timeout: 16000 })
  const site = async (id) =>
    page.evaluate((key) => {
      const a = window.__accord
      const s = a.world.siteById[key]
      a.place(s.town || s.from, 'market', s.yaw, 0.19, 5.2)
      Object.assign(a.game.p, {
        x: s.x + Math.sin(s.yaw) * 2.4,
        z: s.z + Math.cos(s.yaw) * 2.4,
        y: s.y,
        yaw: s.yaw + Math.PI,
      })
    }, id)
  const road = async (sel) =>
    page
      .locator('[data-view=road] ' + sel)
      .first()
      .click({ timeout: 16000 })
  const at = async (name) => {
    const prompt = page.locator('#hud .prompt')
    await prompt.waitFor({ timeout: 18000 })
    for (let i = 0; i < 6; i++) {
      if ((await prompt.textContent()).includes(name)) return press('e')
      await press('Tab')
      await page.waitForTimeout(240)
    }
    throw Error('Cannot select ' + name + ' · ' + (await prompt.textContent()))
  }
  await site('post:wellcross')
  await page.waitForTimeout(700)
  await at('Sella Marr')
  await shot('sella')
  await reply('work 90 min')
  await reply('Back to the post')
  await reply('Meet Kit Marr')
  await reply('Travel together')
  await reply('Back to the post')
  await reply('Trade freight')
  await reply('Load sailcloth')
  await reply('Other business')
  await reply('Enter the workroom')
  const station = async (key) => page.locator('#workroom [data-room="' + key + '"]:visible').click()
  const inside = async (name) => page.locator('#workroom[data-view="' + name + '"]').waitFor()
  await inside('floor')
  await shot('workroom')
  await station('bench')
  await inside('bench')
  await fits('.room-paper')
  const check = page.locator('#workroom [data-room=seal]')
  assert.ok(await check.isDisabled())
  await press('1')
  await press('4')
  await press('Escape')
  await station('bench')
  await inside('bench')
  await press('5')
  assert.ok(await check.isEnabled())
  await page.waitForTimeout(1100)
  await shot('balance')
  await press('e')
  await until(() => window.__accord.game.post.s.stamps.wellcross)
  await station('book')
  await inside('book')
  await shot('ledger')
  await station('floor')
  await station('bed')
  await inside('bed')
  const h = (await state()).hour
  await press('1')
  assert.ok(Math.abs((await state()).hour - h - 1) < 0.001)
  await press('Escape')
  await press('Escape')
  await page.locator('#workroom').waitFor({ state: 'hidden' })
  assert.equal(await page.evaluate(() => window.__accord.game.post.s.holds.length), 2)
  console.log('PASS · invited indoors, balance by key, leave and resume, stamp a shipment, read and rest')
  await press('i')
  const pack = page.locator('[data-view=pack]')
  await pack.locator('.bookplate img').evaluate((img) => img.decode())
  assert.equal(await pack.locator('.manifest').count(), 1)
  assert.match(await pack.locator('.manifest').textContent(), /Sailcloth × 2/)
  await page.waitForTimeout(300)
  await shot('pack-freight')
  await pack.locator('.buyer button').first().click()
  assert.match(await page.evaluate(() => window.__accord.game.post.s.focus), /^post:/)
  await press('j')
  await page.locator('.record [data-act=track]').click()
  assert.ok(await page.evaluate(() => !window.__accord.game.s.waypoint && !window.__accord.game.post.s.focus))
  await page.waitForTimeout(300)
  await shot('field-journal')
  await press('c')
  await page.locator('.lesson summary').first().click()
  await page.locator('[data-act=tutor]:visible').first().click()
  assert.equal(await page.evaluate(() => window.__accord.game.s.waypoint.name), 'Corvin Hale')
  assert.equal(await page.evaluate(() => window.__accord.game.post.s.holds.length), 2)
  console.log('PASS Field book tracks freight, restores the quest compass and points to a real teacher')
  await press('r')
  await fits('#panel')
  for (const tab of ['trade', 'songs', 'crew']) {
    await road('[data-road=page][data-id=' + tab + ']')
    await shot(tab)
  }
  await road('[data-road=pin][data-id="post:millrest"]')
  await press('r')
  await road('[data-road=page][data-id=route]')
  await shot('post-road')
  await road('[data-road=cart][data-id=millrest]')
  // Wait through the 3.2 s arrival. A late Escape after the camera has
  // already handed control back would open the pause menu over Willa.
  await until(() => window.__accord.state().town === 'millrest')
  await until(() => !window.__accord.state().cine)
  assert.ok(await page.locator('#panel').isHidden(), 'the post cart hands control back to the walker')
  const cargo = await page.evaluate(() => window.__accord.game.post.s)
  assert.equal(cargo.partner, 'wellcross')
  assert.equal(cargo.holds[0].good, 'linen')
  assert.equal(cargo.focus, 'post:millrest')
  await site('post:millrest')
  await page.waitForTimeout(650)
  await at('Willa')
  await reply('Ask Kit Marr')
  await shot('letter')
  await press('Escape')
  assert.equal(await page.evaluate(() => window.__accord.game.post.s.completed.wellcross), true)
  const stone = await page.evaluate(() =>
    window.__accord.world.sites.find((s) => s.kind === 'song' && s.realm === 'rillmarch'),
  )
  await site(stone.id)
  await page.waitForTimeout(700)
  await at('Singing stone')
  await shot('chime')
  for (const n of stone.notes) await press(String(n + 1))
  await until(() => window.__accord.game.post.verseCount === 1)
  await press('Escape')
  await press('Escape')
  await page.locator('[data-act=bookmark][data-k="1"]').click({ timeout: 16000 })
  await page.locator('.menu .notice', { hasText: 'bookmark 1' }).waitFor({ timeout: 10000 })
  await shot('bookmarks')
  await press('Escape')
  await page.evaluate(() => window.__accord.place('wellcross', 'pier'))
  console.log(
    'PASS The Tidebound: shift, hire, freight, cart, companion visit, four-note stone and manual bookmark',
  )

  // At both kinds of gangway the player can use the same E prompt.
  // Approach placement shortens only the journey to the quay.
  const crossing = async (id, destination) => {
    await page.evaluate((key) => {
      const a = window.__accord
      const s = a.world.network.landings.find((o) => o.id === key)
      Object.assign(a.game.p, { x: s.x, y: s.y, z: s.z })
    }, id)
    const prompt = page.locator('#hud .prompt')
    await prompt.filter({ hasText: destination }).waitFor()
    if ((await prompt.textContent()).includes('Wait for')) {
      await press('e')
      await until(() => !window.__accord.skipping())
      await prompt.filter({ hasText: 'Board ' }).waitFor()
    }
    await at('Board ')
    await until(() => !!window.__accord.state().onboard)
    assert.equal((await state()).onboard.route, id.split(':')[0])
    await until(() => !!window.__accord.rig.passage)
  }
  await crossing('northern_packet:wellcross', 'Hoarhaven')
  await shot('packet')
  await press('b')
  await until(() => !window.__accord.rig.wide)
  await shot('on-deck')
  await press('b')
  await press('t')
  await reply('Rest until landfall')
  await until(() => !window.__accord.skipping())
  assert.ok((await state()).onboard)
  await page.locator('#hud .prompt', { hasText: 'Step ashore' }).waitFor()
  await at('Step ashore')
  await until(() => !window.__accord.state().onboard)
  await until(() => window.__accord.state().cine)
  await press('Escape')
  await until(() => !window.__accord.state().cine)
  assert.equal((await state()).realm, await page.evaluate(() => window.__accord.world.townById.hoarhaven.realm))
  const delivered = await page.evaluate(() => window.__accord.game.post.s)
  assert.deepEqual(delivered.holds, cargo.holds)
  assert.equal(delivered.partner, cargo.partner)
  console.log('PASS Real gangway, packet ship, deck camera, disembarkation and cargo continuity')
  // The chart: realm hover, open sea, a town's panel and pinning.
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
  assert.equal(await page.locator('.chart-panel [data-act=chart-teleport]').count(), 0)
  await page.click('.chart-panel [data-act=chart-post]')
  assert.ok(await page.evaluate(() => window.__accord.game.s.waypoint?.name.includes('Aerie')))
  await page.evaluate(() => window.__accord.teleport('aerie'))
  await until(() => window.__accord.state().town === 'aerie')
  assert.ok(await page.locator('#panel').isHidden())
  // First sight of Skyreach plays a short fly-over; Escape skips it, as a player would.
  await until(() => window.__accord.state().cine)
  await page.keyboard.press('Escape')
  await until(() => !window.__accord.state().cine)

  // A sky-barge to Halcyra: wait at the mast, step aboard, rest until landfall.
  await crossing('sunward:aerie', 'Halcyra')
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

  const restored = await page.evaluate(() => window.__accord.game.post.s)
  assert.deepEqual(restored.holds, cargo.holds)
  assert.equal(restored.partner, cargo.partner)
  assert.ok(restored.stamps.wellcross)
  assert.ok(restored.completed.wellcross)
  for (const tab of ['journal', 'character', 'pack', 'menu']) {
    await page.evaluate((t) => window.__accord.openPanel(t), tab)
    await fits('#panel')
    await shot(tab)
  }

  // A lethal hit aboard must clear the fade and return control on dry land.
  await page.keyboard.press('Escape')
  await until(() => document.querySelector('#panel').hidden)
  const home = await page.evaluate(() => {
    const game = window.__accord.game
    game.hurt(game.p.hp + 1, false)
    return game.p.home
  })
  await until(() => document.querySelector('#hud .fade').classList.contains('on'))
  await until(
    () => window.__accord.game.p.hp > 0 && !document.querySelector('#hud .fade').classList.contains('on'),
  )
  const recovered = await state()
  assert.equal(recovered.onboard, null)
  assert.equal(recovered.town, home)
  await page.keyboard.press('m')
  await page.locator('#panel section[data-view=chart] canvas').waitFor()
  console.log('PASS Recovery clears the fade, returns the player home and restores input')
  assert.deepEqual(errors, [], 'no errors in the page')
  console.log(
    'PASS The Tidebound: quay, harbourmaster, chart hover and pinning, sky-barge passage, save and reload',
  )
} catch (e) {
  await shot('failure').catch(() => {})
  console.error(errors.join('\n'))
  throw e
} finally {
  await browser.close()
}
