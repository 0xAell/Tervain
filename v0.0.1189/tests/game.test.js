import test from 'node:test'
import assert from 'node:assert/strict'
import { Voyage, readSave, fresh } from '../src/voyage.js'
import { dist, home, islands, plans, terrain, patterns, race, TAU, polar } from '../src/world.js'
import { path, resolve, region, afloat, berth } from '../src/navigation.js'
import { species } from '../src/encounters.js'

function run(g, sec = 1, x = 0, z = 0) {
  for (let n = 0; n < 60 * sec; n++) g.tick(1 / 60, x, z)
}
function arrive(g) {
  let frames = 0
  while ((g.route.length || g.lock > 0) && frames++ < 3000) g.tick(1 / 60)
  assert.ok(frames < 3000, 'route timed out')
}
function travel(g, n) {
  g.sailTo(n)
  arrive(g)
  assert.equal(g.s.at, n, 'landing at ' + n)
}
function task(g, kind) {
  assert.equal(g.goal().obj?.kind ?? g.goal().action, kind, g.goal().body)
  g.follow()
  arrive(g)
}
function talk(g, n) {
  assert.equal(g.dialog?.who, n, 'conversation with ' + n)
  g.select(0)
}
function object(g, kind, cond = () => true) {
  const o = g.current.objects.find((o) => o.kind === kind && cond(o))
  g.order(o, { obj: o })
  arrive(g)
  assert.ok(dist(g.actor, o) < g.reach + 0.05, 'reach ' + kind)
}
function opening() {
  const g = new Voyage()
  travel(g, 0)
  task(g, 'npc')
  g.select(1)
  talk(g, 0)
  task(g, 'tide')
  run(g, 2.4)
  task(g, 'shell')
  task(g, 'repair')
  talk(g, 0)
  assert.equal(g.s.joined[0], true)
  assert.ok(g.ship)
  return g
}
function fight(g) {
  assert.ok(g.battle)
  for (let n = 0; n < 70 * 60 && g.battle; n++) {
    if (g.battle.enemies.some((o) => ['aim', 'dive'].includes(o.phase) && dist(o, g.actor) < 5.72)) g.ring()
    g.tick(1 / 60)
  }
  assert.ok(!g.battle, 'fight resolves')
}
function sing(g, id) {
  object(g, 'listen')
  run(g, 6)
  for (const n of patterns[id]) {
    object(g, 'note', (o) => o.note === n)
  }
}
test('corrupt or incompatible saves fall back safely', () => {
  for (const text of [
    '',
    null,
    '{}',
    'bad',
    '[]',
    JSON.stringify({ ...fresh(), at: 9 }),
    JSON.stringify({ ...fresh(), bag: {} }),
    JSON.stringify({ ...fresh(), built: ['yes'] }),
  ])
    assert.equal(readSave(text), undefined)
  const g = opening()
  assert.deepEqual(readSave(JSON.stringify(g.s)), g.s)
  g.walk()
  assert.deepEqual(readSave(JSON.stringify(g.s)), g.s)
  g.sailTo(2)
  assert.deepEqual(readSave(JSON.stringify(g.s)), g.s)
})
test('all directions of travel between the eight islands stay clear of land', () => {
  const zone = region(-2, [])
  for (const i of islands)
    for (const j of islands)
      if (i !== j) {
        let p = polar(i, Math.PI * 0.48, afloat(i) + 0.2)
        const end = berth(p, j)
        for (const a of path(p, end, zone)) {
          for (let n = 0; n <= 50; n++) {
            const t = n / 50,
              q = { x: p.x + (a.x - p.x) * t, z: p.z + (a.z - p.z) * t }
            for (const b of zone.blocks) assert.ok(dist(q, b) > b.r - 0.012)
          }
          p = a
        }
        assert.ok(dist(p, end) < 1)
      }
})
test('landmarks stay reachable at all stages, including a fully built deck', () => {
  const g = new Voyage()
  g.s.built.fill(true)
  g.s.ebb = true
  g.tide = 1
  for (const i of [home, ...islands]) {
    g.s.at = i.id
    g.s.joined.fill(i === home)
    g.refresh()
    for (const o of i.objects) {
      if (i !== home) assert.ok(terrain(i, o.x, o.z) > (o.tide ? -2.3 : -0.1))
      for (let j = 0; j < 4; j++) {
        const a = resolve(polar(i, (TAU * j) / 4, i.r * 0.59), g.zone)
        const route = path(a, o, g.zone)
        assert.ok(dist(route.at(-1) ?? a, o) < g.reach, o.id + ' ' + o.kind)
      }
    }
  }
})
test('movement is independent of render cadence and manual input cancels travel', () => {
  const g = new Voyage(),
    f = new Voyage()
  run(g, 1, 1)
  for (let i = 0; i < 144; i++) f.tick(1 / 144, 1, 0)
  assert.ok(dist(g.actor, f.actor) < 0.114)
  g.sailTo(2)
  assert.ok(g.route.length)
  run(g, 0.1, 0, 1)
  assert.equal(g.route.length, 0)
  g.walk()
  run(g, 4, 1)
  assert.ok(Math.hypot(g.actor.x, g.actor.z) < 7.6)
})
test('tide reveals collectibles, then withdraws access without losing progress', () => {
  const g = new Voyage()
  travel(g, 0)
  const o = g.current.objects.find((p) => p.kind === 'shell')
  assert.ok(!g.active(o))
  g.ring()
  run(g, 2)
  assert.ok(g.active(o))
  g.ring()
  assert.ok(!g.active(o))
  run(g, 3)
  assert.ok(Math.abs(g.water) < 0.01)
})
test('workshop enforces costs, grants effects, and never charges twice', () => {
  const g = opening()
  g.s.bag.wood = 0
  assert.equal(g.build(0), false)
  for (let n = 0; n < 4; n++) {
    for (const [k, v] of Object.entries(plans[n].needs)) g.s.bag[k] = v
    assert.equal(g.build(n), true)
    assert.equal(g.build(n), false)
    for (const k in plans[n].needs) assert.equal(g.s.bag[k], 0)
  }
  assert.ok(g.speedup > 1)
})
test('Bluefin Key and the wind course reward play, not just arrival', () => {
  const g = opening()
  travel(g, 5)
  task(g, 'fish')
  g.interact()
  assert.equal(g.s.catchCount, 0)
  task(g, 'fish')
  run(g, g.fishing.delay + 0.33)
  g.interact()
  assert.ok(g.s.book[2])
  talk(g, 11)
  task(g, 'record')
  talk(g, 4)
  assert.ok(g.s.letters[0])
  travel(g, 6)
  task(g, 'racing')
  talk(g, 5)
  run(g, 33)
  assert.ok(!g.event && !g.s.letters[1])
  travel(g, 6)
  task(g, 'racing')
  talk(g, 5)
  for (const mark of race) {
    assert.deepEqual(g.goal().p, mark)
    g.order(mark)
    for (let n = 0; n < 600 && g.event && g.goal().p === mark; n++) g.tick(1 / 60)
  }
  assert.ok(!g.event && g.s.letters[1])
  assert.ok(g.s.best > 0 && g.s.best < 32)
})
test('a missed note resets only the current phrase', () => {
  const g = opening()
  travel(g, 7)
  task(g, 'listen')
  run(g, 6)
  object(g, 'note', (o) => o.note === 1)
  assert.equal(g.s.streak[7], 1)
  object(g, 'note', (o) => o.note === 2)
  assert.equal(g.s.streak[7], 0)
  sing(g, 7)
  assert.ok(g.s.letters[2])
})
test('combat can be lost, retried and won without losing supplies', () => {
  const g = opening()
  travel(g, 1)
  task(g, 'npc')
  talk(g, 1)
  const bag = { ...g.s.bag }
  task(g, 'fight')
  run(g, 90)
  assert.equal(g.dialog?.who, 1)
  assert.equal(g.s.joined[1], false)
  assert.deepEqual(g.s.bag, bag)
  talk(g, 1)
  fight(g)
  assert.ok(g.s.joined[1])
})
test('all four voices, save and resume, final battle and three outcomes', () => {
  let g = opening()
  travel(g, 4)
  task(g, 'npc')
  talk(g, 4)
  assert.ok(!g.s.met[4])
  travel(g, 1)
  task(g, 'npc')
  talk(g, 1)
  task(g, 'fight')
  fight(g)
  talk(g, 1)
  assert.ok(g.s.joined[1])
  assert.ok(g.build(0))
  travel(g, 2)
  task(g, 'npc')
  talk(g, 2)
  for (let n = 0; n < 3; n++) task(g, 'seed')
  assert.equal(g.s.seeds, 3)
  task(g, 'garden')
  assert.ok(g.s.planted)
  g = new Voyage(readSave(JSON.stringify(g.s)))
  task(g, 'tide')
  talk(g, 2)
  assert.ok(g.s.joined[2])
  travel(g, 3)
  task(g, 'npc')
  talk(g, 3)
  sing(g, 3)
  talk(g, 3)
  assert.ok(g.s.joined[3])
  travel(g, 4)
  task(g, 'npc')
  talk(g, 4)
  task(g, 'final')
  fight(g)
  assert.equal(g.dialog?.options.length, 2)
  const won = JSON.stringify(g.s)
  assert.ok(g.s.won)
  for (const [index, key] of ['home', 'way', 'chorus'].entries()) {
    g = new Voyage(readSave(won))
    if (index === 2) g.s.letters.fill(true)
    task(g, 'final')
    g.select(index)
    assert.equal(g.s.ending, key)
    talk(g, 4)
    assert.ok(g.ship)
    assert.ok(g.s.joined.every(Boolean))
    travel(g, 0)
  }
})
test('Nilo holds a course during a deck walk and after a saved voyage', () => {
  let g = opening()
  travel(g, 1)
  task(g, 'npc')
  talk(g, 1)
  task(g, 'fight')
  fight(g)
  talk(g, 1)
  g.sailTo(3)
  run(g, 1)
  g.walk()
  assert.ok(g.deck && g.s.piloted)
  const b = { ...g.s.boat }
  run(g, 3)
  assert.ok(dist(b, g.s.boat) > 30)
  g = new Voyage(readSave(JSON.stringify(g.s)))
  run(g, 30)
  assert.equal(g.s.piloted, false)
  assert.ok(g.deck)
  assert.equal(g.port.id, 3)
  g.board()
  run(g, 1)
  g.land()
  assert.equal(g.s.at, 3)
})
test('a player responding to the visible pulse prompt can survive the final waves', () => {
  const g = opening()
  g.s.joined.fill(true, 0, 4)
  travel(g, 4)
  task(g, 'npc')
  talk(g, 4)
  task(g, 'final')
  let wait = 0
  for (let j = 0; j < 6000 && g.battle; j++) {
    if (g.strike && wait === 0) wait = 11
    if (wait && !--wait) g.ring()
    run(g, 1 / 60)
  }
  assert.ok(g.s.won)
})
test('the island trade circuit changes stock, delivers each job once and persists', () => {
  let g = opening()
  for (const at of [0, 1, 2, 3, 0]) {
    travel(g, at)
    object(g, 'merchant')
    if (at !== 0 || g.s.jobs[3] === 1) {
      const before = g.s.bag.pearl
      talk(g, at + 6)
      assert.equal(g.s.bag.pearl, before + 1)
      talk(g, at + 6)
    }
    if (!g.s.jobs[at]) {
      talk(g, at + 6)
      assert.equal(g.s.jobs[at], 1)
      g.select(1)
    }
    g = new Voyage(readSave(JSON.stringify(g.s)))
  }
  assert.deepEqual(g.s.jobs, [2, 2, 2, 2])
  object(g, 'merchant')
  const fruit = g.s.bag.fruit
  g.s.bag.fish = 1
  talk(g, 6)
  assert.equal(g.s.bag.fish, 0)
  assert.equal(g.s.bag.fruit, fruit + 3)
})
test('harvesting the garden works on the last step from every side of a full shell', () => {
  for (let j = 0; j < 16; j++) {
    const s = fresh()
    s.at = -1
    s.built.fill(true)
    s.joined.fill(true)
    Object.assign(s.feet, polar(home, (TAU * j) / 16, home.r * 0.76))
    const g = new Voyage(s)
    object(g, 'nest')
    assert.equal(g.s.bag.fruit, 3, 'picked fruit from approach ' + j)
    assert.ok(!g.active(home.objects.find((o) => o.kind === 'nest')))
  }
})
test('restoring a course cannot overwrite either saved slot while loading', () => {
  const s = fresh(),
    events = []
  s.target = 2
  const g = new Voyage(s, (e) => events.push(e))
  assert.ok(g.route.length)
  assert.deepEqual(events, [])
  arrive(g)
  assert.equal(g.s.at, 2)
})
test('use the windmill, galley and beacon directly after building', () => {
  const s = fresh(),
    events = []
  s.at = -1
  s.joined[0] = true
  s.built.fill(true)
  s.bag.fruit = s.bag.fish = 2
  const g = new Voyage(s, (e) => events.push(e))
  const use = (n) => object(g, 'station', (p) => p.station === n)
  use(0)
  assert.ok(events.some((e) => e.page === 'map'))
  use(3)
  use(3)
  assert.equal(s.bag.fruit, 1)
  assert.equal(s.bag.fish, 1)
  assert.ok(s.gift)
  const beacon = home.objects.find((o) => o.station === 2)
  g.order(beacon, { obj: beacon })
  arrive(g)
  assert.ok(g.ship)
  assert.ok(Object.keys(s.harvest).length)
  travel(g, 1)
  task(g, 'npc')
  talk(g, 1)
  task(g, 'fight')
  assert.equal(g.battle.max, 8)
  assert.equal(s.gift, false)
})
