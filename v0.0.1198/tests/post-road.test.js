import test from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/sim/world.js'
import { Game, SAVE_KEY, readSave } from '../src/sim/game.js'
import { readJourney, writeJourney, JOURNEY_LIMIT } from '../src/sim/folio.js'
import { Journal } from '../src/sim/journal.js'
import { pin } from '../src/ui/postbook.js'
import { CREW, GOODS, HOUSES, VERSES } from '../src/data/houses.js'
import data from '../src/data/world.json' with { type: 'json' }
import story from '../src/data/chronicle.json' with { type: 'json' }

const W = new World(data, story)
const newGame = () => new Game(W)

function visit(g, site) {
  const { x, z, yaw } = typeof site === 'string' ? W.posts[site] : site
  const a = x + Math.sin(yaw) * 1.9,
    b = z + Math.cos(yaw) * 1.9
  const point = W.resolve(a, b, 0.4)
  assert.ok(Math.hypot(a - point.x, b - point.z) < 0.05, 'Clear approach to ' + (site.id || site))
  Object.assign(g.p, { x: a, z: b, y: W.groundAt(a, b) })
  assert.ok(g.post.near(typeof site === 'string' ? W.posts[site] : site))
}

test('25 working posts and 224 roadside stops have a walkable approach and stable identity', () => {
  const g = newGame()
  assert.equal(Object.keys(W.posts).length, 25)
  assert.equal(W.sites.length, 249)
  assert.equal(new Set(W.sites.map((o) => o.id)).size, 249)
  assert.ok(W.roadLength > 46000)
  for (const site of W.sites) {
    assert.equal(W.siteById[site.id], site)
    visit(g, site)
    if (site.kind === 'post') {
      assert.equal(W.locate(g.p.x, g.p.z).town.id, site.town)
      assert.ok(g.post.work(site.town, 'time').ok)
      assert.equal(g.post.work(site.town, 'time').ok, false)
    } else {
      if (site.kind === 'song') assert.ok(!g.post.reach(site, [9, 9, 9, 9]).ok)
      assert.ok(g.post.reach(site, site.notes).ok)
      assert.ok(!g.post.reach(site, site.notes).ok)
    }
  }
  assert.equal(g.post.projectCount, 25)
  assert.equal(g.post.verseCount, 18)
  assert.equal(g.post.realmCount, 6)
  assert.equal(g.post.s.bells, 45)
  assert.equal(g.post.capacity, 6)
  for (const realm in VERSES) assert.ok(g.post.hasSong(realm))
  assert.deepEqual(new Game(W, readSave(g.serialize(), W)).post.s, g.post.s)
  assert.deepEqual(readJourney(writeJourney(g), W), g.s)
})

test('a shift spends 90 minutes, improves terms and increases remaining daily supply once', () => {
  const g = newGame(),
    p = g.post
  assert.equal(p.work('wellcross', 'time').ok, false)
  visit(g, 'wellcross')
  assert.equal(p.stock('wellcross'), 3)
  assert.ok(p.buy('wellcross').ok)
  const oldPrice = p.price('wellcross', 'linen'),
    oldCoin = g.p.coin
  assert.ok(p.work('wellcross', 'time').ok)
  assert.equal(g.s.t, 90)
  assert.equal(g.p.coin, oldCoin + 6)
  assert.equal(p.price('wellcross', 'linen'), oldPrice - 1)
  assert.equal(p.stock('wellcross'), 4)
  g.tick(899.99)
  assert.equal(p.stock('wellcross'), 4)
  g.tick(0.02)
  assert.equal(p.stock('wellcross'), 5)
  assert.ok(!p.work('wellcross', 'freight').ok)
})

test('each cargo has suppliers, distant buyers and an alternative to taking a shift', () => {
  for (const good of Object.keys(GOODS)) {
    const g = newGame(),
      p = g.post
    const from = Object.values(HOUSES).find((h) => h.supply === good).id
    const to = Object.values(HOUSES).find((h) => h.demand === good).id
    assert.notEqual(from, to)
    assert.ok(!p.buy(from).ok)
    visit(g, from)
    const price = p.price(from, good)
    for (let i = 0; i < 2; i++) assert.ok(p.buy(from).ok)
    assert.ok(!p.work(from, 'freight').ok)
    assert.ok(!p.sell(to, 0).ok)
    visit(g, to)
    const sold = p.price(to, good)
    assert.ok(p.sell(to, 0).ok)
    assert.equal(p.s.profit, sold - price)
    assert.equal(p.s.sales, 1)
    assert.equal(g.p.coin, 40 - 2 * price + sold)
    assert.ok(!p.sell(to, -1).ok)
    assert.ok(p.work(to, 'freight').ok)
    assert.equal(p.s.holds.length, 0)
    assert.equal(g.s.t, 0)
    assert.equal(p.s.sales, 1)
    assert.equal(g.p.coin, 40 - 2 * price + sold + GOODS[good].base + 14)
  }
})

test('the pack never loses freight during a refused hire or a change of company', () => {
  const g = newGame(),
    p = g.post
  visit(g, 'wellcross')
  assert.ok(!p.join('wellcross').ok)
  p.work('wellcross', 'time')
  assert.ok(p.join('wellcross').ok)
  for (let i = 0; i < 5; i++) assert.ok(p.buy('wellcross').ok)
  assert.equal(p.stock('wellcross'), 0)
  assert.equal(p.capacity, 6)
  assert.ok(!p.swap(null).ok)
  visit(g, 'hoarhaven')
  p.work('hoarhaven', 'time')
  assert.ok(!p.join('hoarhaven').ok)
  assert.equal(p.s.crew.hoarhaven, undefined)
  assert.equal(p.s.partner, 'wellcross')
  assert.equal(p.s.holds.length, 5)
  p.sell('hoarhaven', 0)
  assert.ok(p.join('hoarhaven').ok)
  assert.equal(p.capacity, 4)
  assert.equal(p.cart('frostmere').fare, 0)
  assert.ok(!p.buy('hoarhaven').ok)
})

test('all six visits survive reload and only pay once', () => {
  for (const [id, crew] of Object.entries(CREW)) {
    const g = newGame()
    visit(g, id)
    g.post.work(id, 'time')
    assert.ok(g.post.join(id).ok)
    assert.ok(!g.post.arrive(crew.to).ok)
    const copy = new Game(W, readSave(g.serialize(), W))
    assert.equal(copy.post.s.partner, id)
    visit(copy, crew.to)
    const coin = copy.p.coin
    assert.ok(copy.post.arrive(crew.to).ok)
    assert.ok(!copy.post.arrive(crew.to).ok)
    assert.equal(copy.p.coin, coin + 18)
    assert.ok(copy.post.swap(null).ok)
    assert.equal(copy.post.s.partner, null)
    assert.ok(copy.post.swap(id).ok)
  }
})

test('a pin survives cart travel and unrelated stops, then clears when work is complete', () => {
  const g = newGame(),
    p = g.post
  visit(g, 'wellcross')
  pin(g, 'post:millrest')
  assert.ok(!p.cart('aerie', true).ok)
  const before = g.p.coin
  assert.ok(p.work('wellcross', 'time').ok)
  assert.ok(p.cart('millrest', true).ok)
  assert.equal(g.p.coin, before + 6 - 4)
  assert.equal(p.s.focus, 'post:millrest')
  assert.equal(g.s.waypoint.x, W.posts.millrest.x)
  visit(g, 'millrest')
  assert.ok(p.work('millrest', 'time').ok)
  assert.equal(p.s.focus, null)
  assert.equal(g.s.waypoint, null)
  assert.equal(p.cart('wellcross', true).fare, 0)
  g.s.onboard = { route: 'highwind', ship: 0 }
  assert.ok(!p.cart('millrest', true).ok)
  g.s.onboard = null
  const stone = W.sites.find((s) => s.kind === 'song')
  pin(g, stone.id)
  visit(g, stone)
  assert.ok(!p.reach(stone, []).ok)
  assert.equal(p.s.focus, stone.id)
  assert.ok(p.reach(stone, stone.notes).ok)
  assert.equal(g.s.waypoint, null)
})

test('every road admits carts in both directions, with no invented sea crossings', () => {
  const g = newGame()
  g.p.coin = 1000
  for (const road of W.realms.flatMap((r) => r.roads)) {
    visit(g, road.from)
    assert.ok(g.post.cart(road.to, true).ok)
    assert.ok(g.post.cart(road.from, true).ok)
  }
  visit(g, 'wellcross')
  g.p.coin = 0
  assert.ok(!g.post.cart('millrest', true).ok)
  for (const r of W.routes) {
    visit(g, r.from)
    assert.equal(g.post.cart(r.to, true).why, 'No direct post road.')
  }
})

test('rolling save recovery and manual bookmarks survive damaged, missing and blocked storage', () => {
  const g = newGame()
  const map = new Map()
  const j = new Journal(() => ({
    getItem: (key) => map.get(key),
    setItem: (k, v) => map.set(k, v),
    removeItem: (key) => map.delete(key),
  }))
  assert.equal(j.current(W).save, null)
  assert.equal(j.bookmark(5, g), false)
  assert.ok(j.store(g))
  assert.ok(j.bookmark(2, g))
  g.tick(90)
  assert.ok(j.store(g))
  assert.equal(j.current(W).save.t, 90)
  map.set(SAVE_KEY, '{"v":1,"player":{"x":2}}')
  assert.equal(j.current(W).recovered, true)
  assert.equal(j.current(W).save.t, 0)
  assert.ok(j.reset())
  assert.equal(j.current(W).save, null)
  assert.ok(j.restore(2, W))
  assert.equal(j.current(W).save.t, 0)
  assert.ok(!j.restore(3, W))
  g.s.onboard = { route: 'retired', ship: 0, lx: 0, ly: 0, lz: 0, yaw: 0 }
  assert.equal(readSave(g.serialize(), W), null)
  assert.equal(readSave('bad json'), null)
  const blocked = new Journal(() => {
    throw Error('No storage')
  })
  assert.deepEqual(blocked.preferences(), {})
  assert.equal(blocked.current(W).save, null)
  assert.equal(blocked.unavailable, true)
  assert.ok(!blocked.store(g))
})

test('the square keeps a sightline to all 25 landmarks and space for the camera', () => {
  for (const town of W.towns) {
    const { anchors, buildings, gardens } = W.plans[town.id]
    const a = anchors.plaza,
      b = buildings.find((b) => b.kind === 'landmark')
    const len = Math.hypot(a.x - b.x, a.z - b.z)
    assert.ok(gardens.length > 3, town.id)
    for (const tree of gardens)
      for (let i = -9; i <= len; i += 0.25) {
        const dist = Math.hypot(tree.x - a.x - ((b.x - a.x) * i) / len, tree.z - a.z - ((b.z - a.z) * i) / len)
        assert.ok(dist > (tree.kind ? 5 : 2.6), town.id + ' path obstruction')
      }
  }
})

test('a working hub follows the water settlement and opens a paid shift the runner can revisit', () => {
  const g = newGame(),
    r = g.post
  assert.equal(r.mill().running, false)
  visit(g, 'millrest')
  assert.ok(r.work('millrest', 'time').ok)
  assert.equal(r.mill().running, true)
  const before = g.p.coin,
    then = g.s.t
  assert.ok(r.grind().ok)
  assert.equal(g.p.coin, before + 4)
  assert.equal(g.s.t, then + 30)
  assert.ok(!r.grind().ok)
  const again = new Game(W, structuredClone(g.s))
  assert.ok(!again.post.grind().ok)
  g.tick(1440)
  assert.equal(r.mill().running, false, 'the barred sluice closes on the second day')
  g.s.flags.wells_free = true
  assert.equal(r.mill().running, true)
  g.s.quests.side_mill_wheel = { state: 'done' }
  assert.ok(r.grind().ok)
  assert.equal(g.p.coin, before + 12)
  g.s.t = 1440 * 2 + 15 * 60 - 450
  assert.equal(r.mill().running, true)
  g.s.flags = { wells_kept: true }
  assert.equal(r.mill().running, false)
  g.s.t -= 200
  assert.equal(r.mill().running, true)
  assert.ok(!r.grind().ok, 'the last 20 minutes cannot fit another half-hour shift')
  g.s.flags = { wells_turn: true }
  g.s.t += 60
  assert.equal(r.mill().running, false)
  g.s.t = 1440 * 2 + 21 * 60 - 450
  assert.equal(r.mill().running, true, 'third night obligation')
  visit(g, 'rillford')
  assert.ok(!r.grind().ok, 'no work at a distance')
  g.tick(1440)
  assert.equal(r.mill().running, false)
})

test('every household has a unique balance with one solution, paid once and only inside', () => {
  const seen = new Set()
  for (const id of Object.keys(HOUSES)) {
    const g = newGame(),
      r = g.post
    const { weights, target } = r.measure(id)
    const strip = weights.join('.') + '/' + target
    assert.ok(!seen.has(strip), id)
    seen.add(strip)
    const solutions = []
    for (let mask = 0; mask < 1 << weights.length; mask++) {
      if (weights.reduce((sum, w, i) => sum + (mask & (1 << i) ? w : 0), 0) === target) solutions.push(mask)
    }
    assert.equal(solutions.length, 1, id)
    const answer = solutions[0]
    assert.ok(!r.weigh(id, answer).ok)
    visit(g, id)
    assert.ok(!r.weigh(id, answer).ok)
    r.work(id, 'time')
    assert.ok(!r.weigh(id, answer | 256).ok)
    assert.ok(!r.weigh(id, answer ^ 1).ok)
    assert.ok(r.weigh(id, answer).ok)
    assert.equal(g.s.post.holds.length, 1)
    assert.equal(g.s.post.holds[0].good, HOUSES[id].supply)
    assert.equal(g.s.post.holds[0].cost, 0)
    const resumed = new Game(W, readSave(g.serialize(), W))
    assert.equal(resumed.post.s.stamps[id], answer)
    assert.ok(!resumed.post.weigh(id, answer).ok)
    resumed.post.s.stamps[id] = answer ^ 1
    assert.equal(readSave(resumed.serialize(), W), null)
    assert.equal(resumed.post.serviceCount, 0)
  }
})

test('a proof for each trade is earned at a buyer, by either delivery or sale', () => {
  const g = newGame(),
    r = g.post
  for (const [index, key] of Object.keys(GOODS).entries()) {
    const id = Object.keys(HOUSES).find((i) => HOUSES[i].supply === key)
    const buyer = Object.keys(HOUSES).find((i) => HOUSES[i].demand === key)
    visit(g, id)
    if (!r.s.helped[id]) r.work(id, 'time')
    const order = r.measure(id)
    const ans = Array.from({ length: 32 }, (_, i) => i).find(
      (m) => order.weights.reduce((n, w, i) => n + (m & (1 << i) ? w : 0), 0) === order.target,
    )
    assert.ok(r.weigh(id, ans).ok)
    assert.equal(r.serviceCount, index)
    visit(g, buyer)
    if (!r.s.helped[buyer] && index % 2 === 0) assert.ok(r.work(buyer, 'freight').ok)
    else assert.ok(r.sell(buyer, 0).ok)
    assert.equal(r.serviceCount, index + 1)
    assert.equal(r.s.proofs[key].to, buyer)
  }
  assert.equal(new Game(W, readSave(g.serialize(), W)).post.serviceCount, 6)
})

test('workroom rests skip only the promised hours and preserve the outdoor location', () => {
  const g = newGame(),
    id = 'wellcross'
  assert.ok(!g.post.lodge(id, 'dawn').ok)
  visit(g, id)
  const { x, z } = g.p
  g.post.work(id, 'time')
  assert.ok(!g.post.lodge(id, 'nothing').ok)
  assert.ok(g.post.lodge(id, 'dawn').ok)
  assert.equal(g.hour(), 6)
  assert.equal(g.post.day, 1)
  assert.ok(g.post.lodge(id, 'hour').ok)
  assert.equal(g.hour(), 7)
  assert.equal(g.p.x, x)
  assert.equal(g.p.z, z)
})

test('portable journeys carry cargo, ship position and a chart pin between browser profiles', () => {
  const g = newGame()
  visit(g, 'wellcross')
  assert.ok(g.post.work('wellcross', 'time').ok)
  assert.ok(g.post.buy('wellcross').ok)
  pin(g, W.posts.millrest.id)
  g.s.onboard = { route: W.routes[0].id, ship: 0, lx: -1, ly: 0, lz: 2, yaw: 0 }
  const before = g.serialize()
  const body = writeJourney(g)
  assert.deepEqual(new Game(W, readJourney(body, W)).s, g.s)
  assert.equal(before, g.serialize())
  assert.equal(readJourney(before, W), null, 'plain save data lacks edition identification')
  assert.equal(readJourney('unfinished', W), null)
  assert.equal(readJourney(body.padEnd(JOURNEY_LIMIT + 1), W), null)
  assert.equal(readJourney(body.replace('tervain.tidebound', 'tervain.accord'), W), null)
  for (const edit of [
    (s) => (s.onboard.ship = 999),
    (s) => (s.player.x = 1000000),
    (s) => (s.player.hp = 0),
    (s) => (s.player.inv.missing = 5),
    (s) => (s.player.skills.blade = 999),
    (s) => (s.post.lines['rillmarch:1'] = 'unrecorded verse'),
    (s) => (s.post.sales = 'one'),
    (s) => (s.post.stock.wellcross.left = -1),
    (s) => (s.quests.main_prologue.count = 'two'),
    (s) => (s.waypoint.name = null),
    (s) => (s.flags = []),
  ]) {
    const file = JSON.parse(body)
    edit(file.journey)
    assert.equal(readJourney(JSON.stringify(file), W), null, String(edit))
  }
  g.p.hp = 0
  assert.equal(writeJourney(g), null)
})

test('replacing a journey keeps local bookmarks and requires space for recovery', () => {
  const data = new Map()
  const j = new Journal(() => ({
    getItem: (k) => data.get(k),
    setItem: (k, v) => data.set(k, v),
  }))
  const previous = newGame()
  previous.tick(12)
  j.store(previous)
  j.bookmark(1, previous)
  const incoming = newGame()
  incoming.tick(73)
  assert.equal(j.replace(null, W), false)
  const full = new Journal(() => ({
    getItem: (k) => data.get(k),
    setItem: (k, v) => {
      if (k === SAVE_KEY + '.previous') throw Error('No space for backup')
      data.set(k, v)
    },
  }))
  assert.equal(full.replace(incoming.s, W), false)
  assert.equal(j.current(W).save.t, 12)
  assert.ok(j.replace(readJourney(writeJourney(incoming), W), W))
  assert.equal(j.current(W).save.t, 73)
  assert.equal(j.folio(1, W).t, 12)
  data.set(SAVE_KEY, 'corrupted')
  assert.equal(j.current(W).save.t, 12)
})
