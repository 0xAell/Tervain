// Production UI playthrough. Review mode shortens travel between encounters.
// No grants, hand-set quest flags, mocked kills, or calls to quest logic to advance.
import assert from 'node:assert/strict'
import { World } from '../src/sim/world.js'
import { readJourney } from '../src/sim/folio.js'
import data from '../src/data/world.json' with { type: 'json' }
import story from '../src/data/chronicle.json' with { type: 'json' }
import { setup } from './browser.mjs'

const { browser, page, errors, shot, until, review } = await setup()
page.setDefaultTimeout(18000)
const press = (k) => page.keyboard.press(k)
const talk = page.locator('#dialogue')
const topics = talk.locator('.topics li')
const visible = () => talk.isVisible()
async function lines() {
  for (let n = 0; n < 30 && (await talk.locator('li.more').isVisible()); n++) await press('Space')
}
async function say(part) {
  await lines()
  const texts = await topics.allTextContents()
  const i = texts.findIndex((t) => t.includes(part))
  assert.ok(i >= 0 && i < 10, 'Cannot choose "' + part + '" from ' + texts)
  await press(String((i + 1) % 10))
  await lines()
}
async function close() {
  if (await visible()) await press('Escape')
}

async function approach({ x, z, y, yaw = 0 }, offset = 2.3) {
  await page.evaluate(
    ([x, z, y, yaw, d]) => {
      const a = window.__accord
      a.approach(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, y, yaw)
    },
    [x, z, y, yaw, offset],
  )
  // Let the simulation refresh the proximity prompt and the arrival cutaway.
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              window.__accord.skipCine()
              done()
            }),
          ),
        ),
      ),
  )
  await page.waitForTimeout(145)
}
async function interact(place, label, d) {
  let current = ''
  for (let pass = 0; pass < 3; pass++) {
    await approach({ ...place, yaw: (place.yaw || 0) + (pass * Math.PI * 2) / 3 }, d)
    for (let n = 0; n < 8; n++) {
      current = await page.evaluate(
        () => document.querySelector('#hud .prompt:not([hidden])')?.textContent || '',
      )
      if (current.includes(label)) return press('e')
      if (!current) break
      await press('Tab')
      await page.waitForTimeout(120)
    }
  }
  throw Error('Missing prompt for ' + label + ' near ' + place.x + ',' + place.z + ' got ' + current)
}
async function visit(id) {
  const n = await page.evaluate((id) => window.__accord.world.npcById[id], id)
  await interact(n, n.name)
  assert.ok(await visible(), n.name + ' did not open a dialogue')
  await lines()
}
async function witness(town) {
  const site = await page.evaluate((t) => window.__accord.world.posts[t], town)
  await interact(site, site.name)
  await say('work 90 min')
  await close()
}
async function songs() {
  const stops = await page.evaluate(() => {
    const a = window.__accord
    const unique = new Map()
    for (const site of a.world.sites)
      if (site.kind === 'song') {
        const key = site.realm + ':' + site.verse
        if (!unique.has(key)) unique.set(key, site)
      }
    return [...unique.values()]
  })
  assert.equal(stops.length, 18)
  for (const [n, s] of stops.entries()) {
    await interact(s, s.name)
    await talk.waitFor()
    const score = await talk.locator('.line').textContent()
    const ns = score.match(/Low|Middle|High/g)
    assert.equal(ns?.length, 4, score)
    if (!n) {
      await say('Hear the carving again')
      await page.waitForTimeout(1000)
      assert.ok(
        await page.evaluate(() => window.__accord.stage.camera.position.toArray().every(Number.isFinite)),
      )
      await shot('stone')
      await say(ns[0] === 'Middle' ? 'High' : 'Middle')
      for (const note of ns.slice(1)) await say(note)
      assert.match(await talk.locator('.line').textContent(), /Try again/)
    }
    for (const note of ns) await say(note)
    await close()
    assert.ok(await page.evaluate((key) => window.__accord.game.post.s.lines[key], s.realm + ':' + s.verse))
  }
  assert.equal(await page.evaluate(() => window.__accord.game.post.realmCount), 6)
  console.log('PASS 18 verses recovered by playing the 18 selected melodies')
}

async function train() {
  await visit('corvin_hale')
  await say('Teach me.')
  const attr = page.locator('button[data-act=attr][data-k=str]:visible')
  for (let n = 0; n < 5; n++) await attr.click()
  const blade = page.locator('button[data-act=skill][data-k=blade]:visible')
  await blade.click()
  assert.ok(await page.evaluate(() => window.__accord.game.p.skills.blade === 1))
  await press('Escape')
  assert.ok(await page.locator('#shop').isHidden())
  assert.ok(await visible(), 'leaving a lesson returns to the trainer')
  await close()
  await press('i')
  await page.locator('[data-view=pack] [data-act=use][data-k=arming_sword]').click()
  await press('i')
  assert.equal(await page.evaluate(() => window.__accord.game.p.weapon), 'arming_sword')
  console.log('PASS Spent earned experience and coin on strength and the first blade lesson')
}

// Fight from a standing start. Aim the regular camera and hold forward, strike
// or drink. Only the approach to a fresh spawn is shortened.
async function hunt(id, { creature, realm }) {
  const spawn = await page.evaluate(
    ([type, realm]) => {
      const a = window.__accord,
        g = a.game
      for (const z of a.world.zones.filter((z) => z.type === type && (!realm || realm === z.realm))) {
        for (const [i, [x, zz]] of z.spawns.entries()) {
          if (g.s.kills[z.id + ':' + i] != null) continue
          return { x, z: zz, y: a.world.terrain.height(x, zz) }
        }
      }
    },
    [creature, realm],
  )
  assert.ok(spawn, 'No available ' + creature)
  await approach(spawn, 7)
  let walking = false,
    swinging = false
  const untilTime = Date.now() + 30000
  try {
    while (Date.now() < untilTime) {
      const target = await page.evaluate((type) => {
        const a = window.__accord,
          p = a.game.p,
          dist = (c) => Math.hypot(p.x - c.x, p.z - c.z)
        const c = a.wildlife.filter((c) => c.hp > 0 && c.type === type).sort((x, y) => dist(x) - dist(y))[0]
        if (c) a.rig.yaw = Math.atan2(p.x - c.x, p.z - c.z)
        return { d: c ? dist(c) : null, hp: p.hp }
      }, creature)
      assert.ok(target.hp > 0, 'Defeated by ' + creature)
      if (target.hp < 48) await press('q')
      if (target.d != null) {
        if (!swinging && target.d < 2.8) {
          await page.keyboard.down('f')
          swinging = true
        }
        if (swinging && target.d > 3.4) {
          await page.keyboard.up('f')
          swinging = false
        }
        if (!walking && target.d > 1.85) {
          await page.keyboard.down('w')
          walking = true
        }
        if (walking && target.d < 1.65) {
          await page.keyboard.up('w')
          walking = false
        }
      }
      const changed = await page.evaluate(
        ([id, type]) => {
          const g = window.__accord.game
          return (
            g.step(id)?.goal.type !== 'slay' ||
            window.__accord.wildlife.some((c) => c.type === type && c.state === 'dead')
          )
        },
        [id, creature],
      )
      if (changed) return
      await page.waitForTimeout(85)
    }
    throw Error('Could not finish a fight with ' + creature)
  } finally {
    await page.keyboard.up('f')
    await page.keyboard.up('w')
  }
}
async function inspect(id) {
  return page.evaluate((id) => {
    const g = window.__accord.game
    const q = g.quest(id)
    const step = g.step(id),
      goal = step?.goal
    return {
      title: q.title,
      giver: q.giver,
      status: g.qs(id),
      goal,
      alt: step?.alt,
      choices: step?.choice?.options.map((o) => o.flag),
      target: g.target(id),
      item: goal?.item ? window.__accord.world.items[goal.item].name : null,
      count: goal?.item ? g.count(goal.item) : null,
    }
  }, id)
}
async function turn(id, index = 0) {
  const { title, giver, status, goal, alt, choices, target, item } = await inspect(id)
  if (!status) {
    await visit(giver)
    await say(title)
    await say('I will do it')
    await close()
    return
  }
  if (goal.type === 'slay') return hunt(id, goal)
  if (goal.type === 'collect') return interact(target, 'Gather ' + item, 1.05)
  if (goal.type === 'reach') return approach(target, 16)
  if (goal.npc || alt?.npc) {
    await visit(goal.npc || alt.npc)
    await say(title)
  } else if (goal.type === 'use') {
    await interact(target, target.verb, 1.95)
    await lines()
  } else throw Error('Unknown goal ' + goal.type)
  if (choices) {
    assert.ok(await visible(), id + ' missing choices')
    const chosen = topics.nth(index)
    assert.ok(await chosen.isVisible())
    assert.ok(!(await chosen.getAttribute('class'))?.includes('dim'))
    await shot(choices[index] + '-choice')
    await press(String(index + 1))
    await lines()
    assert.ok(await page.evaluate((flag) => window.__accord.game.s.flags[flag], choices[index]))
    if (choices[index] === 'wells_turn') {
      await close()
      await interact(target, target.verb, 3)
      await talk.getByText(/Shared water/).waitFor()
      await shot('rill-ledger')
      await lines()
    }
  }
  await close()
}
async function quest(id) {
  for (let n = 0; n < 24; n++) {
    const q = await inspect(id)
    if (q.status?.state === 'done') {
      console.log('PASS', id, q.title)
      return
    }
    if (id === 'main_moot' && q.choices) return
    if (process.env.VERBOSE) console.log('Turn', id, n, q.status?.step, q.goal?.type, q.count)
    await turn(id, id === 'main_wells' ? 2 : 0)
    const next = await inspect(id)
    assert.ok(
      next.count !== q.count || JSON.stringify(q.status) !== JSON.stringify(next.status),
      id + ' stalled at ' + JSON.stringify(q.goal || q.giver),
    )
  }
  throw Error('Quest too long ' + id)
}

async function start(kind) {
  await page.goto(review.href, { waitUntil: 'load' })
  await until(() => window.__accord?.ready)
  await page.click('#title [data-act=' + kind + ']')
  await until(() => window.__accord.state().running)
  await page.evaluate(() => window.__accord.skipCine())
}

try {
  await start('new')
  await quest('main_prologue')
  await witness('rillford')
  await witness('millrest')
  await quest('main_wells')
  const side = await page.evaluate(() =>
    window.__accord.world.chronicle.quests
      .filter((q) => q.kind === 'side')
      .map((q) => ({ id: q.id, fight: q.steps.some((s) => s.goal.type === 'slay') })),
  )
  assert.equal(side.length, 14)
  for (const q of side.filter((q) => !q.fight)) await quest(q.id)
  await train()
  for (const q of side.filter((q) => q.fight)) await quest(q.id)
  for (const id of ['main_salt', 'main_forge', 'main_winds', 'main_oases', 'main_lanterns']) await quest(id)
  await songs()
  await press('j')
  await page.locator('.dies .earned').first().waitFor()
  assert.equal(await page.locator('.dies .earned').count(), 6)
  await page.waitForTimeout(400)
  await shot('six-seals')
  await press('j')
  await quest('main_moot')
  await press('F5')
  const snapshot = await page.evaluate(() => localStorage.getItem('tervain.tidebound.save'))
  assert.equal(JSON.parse(snapshot).quests.main_moot.step, 2)
  const world = new World(data, story)
  for (const [index, flag] of ['written', 'amended', 'common'].entries()) {
    if (index) {
      await page.evaluate((s) => localStorage.setItem('tervain.tidebound.save', s), snapshot)
      await start('continue')
    }
    await turn('main_moot', index)
    await until(() => window.__accord.state().cine)
    const outcome = await page.evaluate(() => window.__accord.game.s)
    assert.ok(outcome.flags[flag])
    assert.deepEqual(
      readJourney(JSON.stringify({ edition: 'tervain.tidebound', journey: outcome }), world),
      JSON.parse(JSON.stringify(outcome)),
    )
    assert.equal(Object.values(outcome.quests).filter((q) => q.state === 'done').length, 22)
    await page.waitForTimeout(1100)
    await shot(flag + '-epilogue')
    console.log('PASS All 22 quests with ending', flag)
  }
  assert.deepEqual(errors, [])
} catch (e) {
  await shot('failure').catch(() => {})
  console.error(errors.join('\n'))
  console.error(
    await page
      .evaluate(() => ({
        player: window.__accord?.game?.p,
        prompt: document.querySelector('#hud .prompt:not([hidden])')?.textContent,
        talk: document.querySelector('#dialogue:not([hidden])')?.innerText,
      }))
      .catch(() => {}),
  )
  throw e
} finally {
  await browser.close()
}
