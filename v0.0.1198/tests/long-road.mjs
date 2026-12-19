// One long control-only playthrough. The route planner reads the game and
// merchant positions, then steers with keys. It never places a character,
// advances the clock or grants an item. Use the campaign check for coverage
// of every quest branch. This slower run is for journeys between objectives.
import { setup } from './browser.mjs'
import { W, route, distance } from './route-finder.mjs'
import { routeBetween } from '../src/sim/itinerary.js'
import assert from 'node:assert/strict'
import { resolve, join } from 'node:path'
import { writeFileSync, readFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const out = (process.env.CAPTURES ||= mkdtempSync(join(tmpdir(), 'tervain-passage-')))
const build = new URL('../dist/Tervain-The-Tidebound.html', import.meta.url)
const digest = (data) => createHash('sha256').update(data).digest('hex')
const binary = digest(readFileSync(fileURLToPath(build)))
const { browser, page, errors, shot, state, until, review } = await setup(build.href)
const resume = process.env.READ
const suffix = () => routeLog.points.length
const routeLog = {
  binary,
  resume: resume ? digest(readFileSync(resolve(resume))) : null,
  points: [],
  stops: [],
}
console.log('Writing this run to', out, 'using', binary)
function record(p, kind = 'walk') {
  const prev = routeLog.points.at(-1)
  if (!prev || kind !== 'walk' || distance(p, prev) > 15)
    routeLog.points.push({
      t: Math.round(p.t * 10) / 10,
      x: Math.round(p.x * 10) / 10,
      z: Math.round(p.z * 10) / 10,
      kind,
    })
}
const keys = page.keyboard
const saylog = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)
const press = (k) => keys.press(k)
const wait = (t) => page.waitForTimeout(t)
const talk = page.locator('#dialogue')
const topics = talk.locator('.topics li')
const lines = async () => {
  for (let i = 0; i < 18 && (await talk.locator('li.more').isVisible()); i++) await press('Space')
}
async function say(text) {
  await lines()
  const texts = await topics.allTextContents()
  const i = texts.findIndex((s) => s.includes(text))
  if (i < 0) throw Error('Could not find ' + text + ' in ' + texts)
  await topics.nth(i).click({ timeout: 16000 })
  await lines()
}
async function close() {
  if (await talk.isVisible()) await press('Escape')
  if ((await state()).cine) await press('Escape')
}
const read = () =>
  page.evaluate(() => {
    const a = window.__accord,
      g = a.game,
      p = g.p
    return {
      x: p.x,
      z: p.z,
      y: p.y,
      yaw: a.rig.yaw,
      t: g.s.t,
      hp: p.hp,
      sp: p.sp,
      cine: a.state().cine,
      boat: g.s.onboard?.route,
    }
  })
const prompt = () =>
  page.evaluate(() => document.querySelector('#hud .prompt:not([hidden])')?.textContent || '')
const pi = Math.PI,
  wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v))
const direction = [['w'], ['w', 'd'], ['d'], ['s', 'd'], ['s'], ['s', 'a'], ['a'], ['w', 'a']]
const held = new Set()
async function setKeys(list = []) {
  for (const k of held)
    if (!list.includes(k)) {
      await keys.up(k)
      held.delete(k)
    }
  for (const k of list)
    if (!held.has(k)) {
      await keys.down(k)
      held.add(k)
    }
}
async function travel(target, range = 1.75) {
  let start = await read(),
    d = distance(start, target)
  saylog(
    'GO',
    target.name || target.id || target.verb || 'step',
    d.toFixed(2),
    'm from',
    start.x.toFixed(1),
    start.z.toFixed(1),
    'to',
    target.x.toFixed(1),
    target.z.toFixed(1),
  )
  if (d <= range) return
  const started = performance.now()
  let distanceWalked = 0,
    retries = 0,
    last = start,
    stuck = 0
  try {
    outer: while (retries < 5) {
      const path = route(last, target, Math.max(0.82, range - 0.1 * retries))
      if (d >= 40) saylog('PLOT', path.length, 'turns')
      let next = Math.floor(distanceWalked / 150) * 150 + 150
      for (let i = 0; i < path.length; i++) {
        const p = path[i]
        while (true) {
          assert.ok(performance.now() - started < 90000 + d * 1400, 'Travel timed out')
          const s = await read(),
            diff = distance(s, last)
          record(s)
          if (s.cine) {
            await setKeys()
            await press('Escape')
            await wait(350)
            continue
          }
          if (s.boat) {
            if (target.route?.id === s.boat) return
            throw Error('Unexpectedly aboard ' + s.boat)
          }
          if (s.hp <= 0) throw Error('Unconscious at ' + JSON.stringify(s))
          distanceWalked += diff
          if (distanceWalked > next) {
            next += 150
            saylog('WALK', Math.round(distanceWalked), Math.round(s.hp), 'hp', Math.round(s.x), Math.round(s.z))
            await shot('leg-' + Math.round(target.x) + '-' + suffix())
          }
          if (distanceWalked > 2.5 * d + 45) throw Error('Excess travel, ' + JSON.stringify(s))
          last = s
          const dz = p.z - s.z,
            dx = p.x - s.x,
            ds = Math.hypot(dx, dz)
          if (distance(s, target) < range + 0.15) return
          if (ds < (i === path.length - 1 ? 0.29 : 0.52)) break
          const angle = wrap(s.yaw - Math.atan2(-dx, -dz))
          const dir = direction[(Math.round((angle * 4) / pi) + 8) % 8]
          const opts = [...dir]
          if (ds > 3.2 && Math.abs(angle) > 0.19) opts.push(angle > 0 ? 'ArrowRight' : 'ArrowLeft')
          if (ds < 1.7) opts.push('Control')
          else if (ds > 4.2) opts.push('Shift')
          await setKeys(opts)
          if (diff < 0.012) stuck++
          else stuck = 0
          if (stuck > 8) {
            await setKeys()
            stuck = 0
            saylog('BLOCKED', s.x, s.z, 'to', p.x, p.z, 'leg', i, 'of', path.length)
            await shot('block' + retries)
            if (retries >= 1) await press('Space')
            retries++
            continue outer
          }
          await wait(ds > 2.5 ? 116 : 70)
        }
      }
      await setKeys()
      last = await read()
      if (distance(last, target) < range + 0.45) return
      retries++
    }
    throw Error('Stalled at ' + JSON.stringify(last))
  } finally {
    await setKeys()
    await wait(255)
  }
}
async function approach(target, label, range = 1.85) {
  if ((await state()).cine) await press('Escape')
  for (let k = 0; k < 2; k++) {
    await travel(target, range - 0.58 * k)
    let labels = []
    for (let i = 0; i < 10; i++) {
      let current = await prompt()
      if (current.includes(label)) {
        saylog('E', label)
        await press('e')
        await wait(160)
        return
      }
      if (!current || labels.includes(current)) break
      labels.push(current)
      await press('Tab')
      await wait(160)
    }
    saylog('prompts', labels)
  }
  throw Error('No interaction for ' + label)
}
async function npc(id) {
  const n = W.npcById[id]
  await approach(n, n.name)
  await talk.waitFor({ timeout: 5000 })
  await lines()
}
async function witness(id, crew = false) {
  const n = W.posts[id]
  await approach(n, n.name, 2.75)
  await say('work 90 min')
  if (crew) {
    for (const s of [
      'Back to the post',
      'Meet Kit Marr',
      'Travel together',
      'Back to the post',
      'Trade freight',
      'Load sailcloth',
    ])
      await say(s)
    await shot('sella')
  }
  await close()
}
const inspect = (id) =>
  page.evaluate((id) => {
    const g = window.__accord.game
    const q = g.quest(id),
      step = g.step(id),
      goal = step?.goal
    return {
      title: q.title,
      giver: q.giver,
      status: g.qs(id),
      goal,
      alt: step?.alt,
      choices: step?.choice?.options.map((v) => v.flag),
      target: g.target(id),
      item: goal?.item ? window.__accord.world.items[goal.item].name : null,
    }
  }, id)
async function clearGround(id) {
  const { goal, target } = await inspect(id)
  if (goal.type !== 'slay') return
  const type = goal.creature
  const foes = () =>
    page.evaluate((type) => {
      const a = window.__accord,
        p = a.game.p
      const living = a.wildlife
        .filter((k) => k.type === type && k.state !== 'dead')
        .map((c) => ({ ...c, d: Math.hypot(p.x - c.x, p.z - c.z) }))
        .sort((a, b) => a.d - b.d)
      return {
        x: p.x,
        z: p.z,
        yaw: a.rig.yaw,
        hp: p.hp,
        maxHp: a.game.maxHp(),
        sp: p.sp,
        potions: a.game.count('healing_draught'),
        count: a.game.qs(a.game.tracked()?.id)?.count,
        foe: living[0],
        danger: living.some((c) => c.state === 'attack' || c.state === 'chase'),
      }
    }, type)
  let s = await foes()
  if (!s.foe) {
    await travel(target, Math.min(target.radius * 0.8, 75))
    await wait(680)
  }
  let last = null,
    near = 0
  try {
    for (let k = 0; k < 650; k++) {
      if ((await inspect(id)).goal?.type !== 'slay' && !(await foes()).danger) break
      s = await foes()
      const enemy = s.foe
      if (!enemy || s.hp <= 0) throw Error('No opponent or no hp ' + JSON.stringify(s))
      if (last !== enemy.key + ':' + enemy.hp || k % 25 === 0) {
        saylog(
          'HUNT',
          enemy.key,
          enemy.hp,
          'runner',
          Math.round(s.hp),
          Math.round(s.sp),
          'd',
          enemy.d.toFixed(2),
        )
        last = enemy.key + ':' + enemy.hp
      }
      if (s.hp < s.maxHp * 0.46 && s.potions > 0) await press('q')
      if (enemy.d > 24 && !s.danger) {
        await setKeys()
        await travel(enemy, 13)
        continue
      }
      const angle = wrap(s.yaw - Math.atan2(s.x - enemy.x, s.z - enemy.z))
      let wanted = []
      if (Math.abs(angle) > 0.155) wanted.push(angle > 0 ? 'ArrowRight' : 'ArrowLeft')
      if (enemy.d > 2.48 && Math.abs(angle) < 0.58) wanted.push('w')
      if (enemy.d < 3.6 && Math.abs(angle) < 0.8) {
        if (!near++) {
          await shot('enemy-' + type)
        }
        if (enemy.wind > 0 && enemy.wind < 0.179) wanted.push('v')
        else if (enemy.d < 3.15 || enemy.state === 'chase') wanted.push('f')
      }
      await setKeys(wanted)
      await wait(75)
    }
  } finally {
    await setKeys()
  }
  assert.notEqual((await inspect(id)).goal?.type, 'slay')
  await wait(400)
  saylog('HUNT DONE', id, Math.round((await read()).hp))
  await shot('hunt-' + type)
}

async function turn(id) {
  const { title, giver, status, goal, choices, target, item, alt } = await inspect(id)
  saylog(id, status?.step, JSON.stringify(goal))
  if (!status) {
    await npc(giver)
    await say(title)
    await say('I will do it')
  } else if (goal.type === 'reach') await travel(target, 8)
  else if (goal.type === 'collect') {
    await approach(target, 'Gather ' + item, 1.3)
    await wait(300)
  } else if (goal.npc || alt?.npc) {
    await npc(goal.npc || alt.npc)
    await say(title)
  } else if (goal.type === 'use') {
    await approach(target, target.verb, goal.object === 'rill_sluice' ? 5.4 : 3)
    await lines()
  } else throw Error('Unplanned goal ' + JSON.stringify(goal))
  if (choices) {
    const idx = choices.indexOf('wells_turn')
    await shot('ruling-' + id)
    await press(String(idx === -1 ? 1 : idx + 1))
    await lines()
    if (id === 'main_moot') return
  }
  await close()
}
async function quest(id) {
  for (let i = 0; i < 20; i++) {
    const q = await inspect(id)
    if (q.status?.state === 'done') {
      saylog('PASS', id, q.title)
      return
    }
    await turn(id)
  }
  throw Error('Exceeded steps in ' + id)
}
async function save(label) {
  await close()
  await press('Escape')
  const [save] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="export"]')])
  const file = join(out, label + '.journey.json')
  await save.saveAs(file)
  const data = readFileSync(file)
  const journey = JSON.parse(data).journey
  const { x, z, level, coin } = journey.player
  record({ x, z, t: journey.t }, 'stop')
  routeLog.stops.push({ label, x, z, t: journey.t, coin, level, sha256: digest(data) })
  writeFileSync(join(out, 'passage.json'), JSON.stringify(routeLog, null, 2) + '\n')
  await press('Escape')
  await wait(350)
  await shot(label)
  saylog('SAVED', label, JSON.stringify((await state()).quests))
}

async function cart(id) {
  await press('r')
  await wait(210)
  const el = page.locator('[data-road=page][data-id=route]')
  if ((await el.isVisible()) && (await el.isEnabled())) await el.click()
  const cards = page.locator('[data-road=cart]')
  saylog('CART', id, await cards.allTextContents())
  await page
    .locator('[data-road=cart][data-id=' + id + ']')
    .first()
    .click({ timeout: 16000 })
  await until((id) => window.__accord.state().town === id, id)
  await until(() => !window.__accord.state().cine)
  await wait(380)
}
async function rest(goal = 'Rest until morning') {
  await press('t')
  await say(goal)
  await until(() => !window.__accord.skipping())
  await wait(480)
}
async function takeBoat(leg) {
  const goal = W.townById[leg.to].name
  await travel(leg, 2.5)
  if (!(await read()).boat) {
    for (let t = 0; t < 4; t++) {
      const cur = await prompt()
      if (cur.includes(goal)) break
      await press('Tab')
      await wait(170)
    }
    saylog('DEPART', goal, await prompt())
    assert.ok((await prompt()).includes(goal))
    if ((await prompt()).includes('Wait for')) {
      await press('e')
      await wait(200)
      await until(() => !window.__accord.skipping())
      await wait(370)
    }
    for (let j = 0; j < 7 && !(await prompt()).includes('Board '); j++) {
      await press('Tab')
      await wait(160)
    }
    assert.ok(
      (await prompt()).includes('Board ') && (await prompt()).includes(goal),
      'Boarding ' + (await prompt()),
    )
    await press('e')
  }
  await until(() => !!window.__accord.state().onboard)
  assert.equal((await state()).onboard.route, leg.route.id)
  await wait(1400)
  await shot('aboard-' + leg.route.id)
  await rest('Rest until landfall')
  await until(() => document.querySelector('#hud .prompt').textContent.includes('Step ashore'))
  await shot('dock-' + leg.to)
  await press('e')
  await until(() => !window.__accord.state().onboard)
  await wait(380)
  if ((await state()).cine) await press('Escape')
  await wait(550)
  saylog('ARRIVAL', goal, (await state()).town)
  assert.equal((await state()).realm, W.townById[leg.to].realm)
}
async function trip(id) {
  let s = await state()
  if (!s.town) {
    const p = await read(),
      city = W.towns.filter((t) => t.realm === s.realm).sort((a, b) => distance(p, a) - distance(p, b))[0]
    await travel(W.posts[city.id], 4.2)
    s = await state()
  }
  if (s.town === id) return
  const path = routeBetween(W, s.town, id, await page.evaluate(() => window.__accord.game.s.flags))
  assert.ok(path, 'No route to ' + id)
  for (const leg of path) {
    if (leg.kind === 'road') await cart(leg.to)
    else await takeBoat(leg)
    await save('arrived-' + leg.to + '-' + routeLog.stops.length)
  }
}
async function start() {
  page.setDefaultTimeout(45000)
  await page.context().setOffline(true)
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('Unexpected network request on the standalone journey')
  })
  await page.goto(review.href)
  await until(() => window.__accord?.ready)
  if (resume) {
    await page.setInputFiles('#journey-file', resolve(resume))
    await page.click('#journey .accept')
  } else await page.click('#title [data-act=new]')
  await until(() => window.__accord.state().running)
  if ((await state()).cine) await press('Escape')
  await wait(420)
  saylog('START', await state())
}
const legs = {
  quay: async () => {
    await npc('teodor_brine')
    await say('next ship')
    await close()
    await quest('main_prologue')
    await save('courtyard')
  },
  courtyard: async () => {
    await witness('wellcross', true)
    await cart('millrest')
    await save('mill')
  },
  mill: async () => {
    const w = W.posts.millrest
    await approach(w, w.name, 2.75)
    await say('Ask Kit Marr')
    await shot('letter')
    await close()
    await witness('millrest')
    await save('willas')
  },
  willas: async () => {
    await cart('rillford')
    await witness('rillford')
    await turn('main_wells')
    await save('odo')
  },
  odo: async () => {
    await cart('millrest')
    await turn('main_wells')
    await save('hanne')
  },
  hanne: async () => {
    await rest()
    const p = await read()
    const { point } = W.sluice
    const sign = distance(p, point(65, 3)) < distance(p, point(-65, 3)) ? 1 : -1
    const bank = point(61 * sign, 3)
    const gate = point(0, 3)
    saylog('Sluice', bank, gate, 'sign', sign)
    await travel(bank, 1.93)
    await save('gate')
    await travel(gate, 1.4)
    await turn('main_wells')
    await save('ruling')
  },
  ruling: async () => {
    const { point } = W.sluice
    await travel(point(-61, 3), 1.5)
    await travel(W.posts.millrest, 2.5)
    await save('downriver')
  },
  downriver: async () => {
    await cart('rillford')
    await turn('main_wells')
    assert.equal((await inspect('main_wells')).status.state, 'done')
    await save('first-seal')
  },
  'first-seal': async () => {
    await trip('wellcross')
    await trip('hoarhaven')
    await save('north')
  },
  north: async () => {
    await rest()
    await turn('main_salt')
    await trip('kettlewick')
    await turn('main_salt')
    await trip('greyhowe')
    await save('hunt')
  },
  hunt: async () => {
    await clearGround('main_salt')
    await save('after-hunt')
    await turn('main_salt')
    await trip('hoarhaven')
    await turn('main_salt')
    await save('second-seal')
  },
  'second-seal': async () => {
    await rest()
    await trip('ashquay')
    await trip('cinderholt')
    await turn('main_forge')
    await trip('caldera_watch')
    await save('fire')
  },
  fire: async () => {
    if ((await state()).hour < 7 || (await state()).hour > 17) await rest()
    while ((await inspect('main_forge')).goal?.type === 'collect') {
      const q = await inspect('main_forge')
      await turn('main_forge')
      const w = await inspect('main_forge')
      saylog('picked', q.target.id, await page.evaluate(() => window.__accord.game.p.inv))
      if (w.target === null || w.target.id === q.target.id) throw Error('no progress with ore')
      await save('gather-' + q.target.id.replaceAll(':', '-'))
    }
    await trip('cinderholt')
    await turn('main_forge')
    await turn('main_forge')
    await save('third-seal')
  },
  'third-seal': async () => {
    await trip('aerie')
    await trip('windhallow')
    await turn('main_winds')
    await trip('cloudmarch')
    await save('wind')
  },
  wind: async () => {
    await clearGround('main_winds')
    await save('after-harriers')
    await turn('main_winds')
    await trip('windhallow')
    await turn('main_winds')
    await turn('main_winds')
    await save('fourth-seal')
  },
  'fourth-seal': async () => {
    await trip('halcyra')
    await turn('main_oases')
    await trip('mirage_wells')
    await turn('main_oases')
    await save('desert')
  },
  desert: async () => {
    if ((await state()).hour < 7 || (await state()).hour > 15) await rest()
    await save('depart')
    await turn('main_oases')
    await save('coffer')
  },
  coffer: async () => {
    await trip('duneport')
    await trip('halcyra')
    await turn('main_oases')
    await save('fifth-seal')
  },
  'fifth-seal': async () => {
    await trip('duneport')
    await trip('stiltwater')
    await turn('main_lanterns')
    await save('fen')
  },
  fen: async () => {
    for (let i = 0; i < 3; ++i) {
      const u = await inspect('main_lanterns')
      if (u.goal?.type !== 'collect') break
      await turn('main_lanterns')
      await save('moss' + i)
    }
    await trip('glowmere')
    await turn('main_lanterns')
    await save('remedy')
    await trip('mossgate')
    await turn('main_lanterns')
    await trip('stiltwater')
    await turn('main_lanterns')
    await save('sixth-seal')
  },
  'sixth-seal': async () => {
    await trip('southwatch')
    await trip('wellcross')
    await turn('main_moot')
    await save('passage')
    await trip('moot_harbor')
    await save('moot')
  },
  moot: async () => {
    if ((await state()).hour < 5 || (await state()).hour > 18) await rest()
    await turn('main_moot')
    await save('assembly')
    await turn('main_moot')
    await wait(1600)
    if ((await state()).cine) {
      await shot('final-assembly')
      await wait(6100)
      await shot('final-moot')
      await wait(20000)
      await shot('final-moot-2')
      for (let k = 0; k < 14 && (await state()).cine; k++) {
        await press('Space')
        await wait(570)
      }
    }
    await wait(840)
    await save('returned')
  },
}
try {
  const names = Object.keys(legs)
  const from = process.env.PHASE || 'quay'
  const untilStop = process.env.THROUGH || names.at(-1)
  assert.ok(
    names.includes(from) && names.indexOf(untilStop) >= names.indexOf(from),
    'Choose a valid stretch in the route book.',
  )
  if (from !== 'quay') assert.ok(resume, 'Supply a matching exported save in READ')
  await start()
  for (const label of names.slice(names.indexOf(from), names.indexOf(untilStop) + 1)) {
    console.log('SECTION', label)
    await legs[label]()
    assert.deepEqual(errors, [])
  }
  if (untilStop === 'moot') {
    const result = await state()
    const done = Object.entries(result.quests).filter(
      ([id, value]) => id.startsWith('main_') && value.startsWith('done:'),
    )
    assert.equal(done.length, 8)
    assert.ok(await page.evaluate(() => window.__accord.game.s.flags.written))
    console.log('PASS All eight main quests, final reading and a returned journey.')
  }
  saylog('END', await state())
  assert.deepEqual(errors, [])
} catch (e) {
  console.log('Error', e, 'STATE', await state(), 'Prompt', await prompt(), 'ERRORS', errors)
  if (!page.isClosed()) await shot('issue')
  process.exitCode = 1
} finally {
  await browser.close()
}
