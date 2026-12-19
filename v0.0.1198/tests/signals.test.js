import test from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import { residentTopics } from '../src/sim/neighbours.js'
import { pin } from '../src/ui/postbook.js'
import { writeJourney, readJourney } from '../src/sim/folio.js'
import { advice, trace, solve, lineState, sendLight, settleLine, returnWithWatch } from '../src/sim/signals.js'
import data from '../src/data/world.json' with { type: 'json' }
import story from '../src/data/chronicle.json' with { type: 'json' }
const W = new World(data, story)
function near(g, lamp) {
  const d = lamp.yaw
  const x = lamp.x + 2.5 * Math.sin(d),
    z = lamp.z + 2.5 * Math.cos(d)
  Object.assign(g.p, { x, z, y: W.groundAt(x, z) })
}
test('six lines, eighteen unique shutter plates, one solution per plate', () => {
  assert.equal(W.watches.length, 6)
  assert.equal(Object.keys(W.lampById).length, 18)
  assert.equal(new Set(W.lamps.map((l) => JSON.stringify(l.glass.mirrors))).size, 18)
  for (const w of W.watches) {
    assert.equal(w.realm, W.townById[w.home].realm)
    assert.deepEqual(
      w.lamps.map((l) => l.glass.mirrors.length),
      [2, 4, 6],
    )
    for (const { glass: g, name } of w.lamps) {
      const n = g.mirrors.length
      const all = Array.from({ length: 1 << n }, (_, i) => i).filter((i) => trace(g, i).ok)
      assert.deepEqual(all, [solve(g)], name)
      assert.equal(trace(g, g.initial).ok, false)
      assert.equal(new Set(trace(g, all[0]).struck).size, n)
      for (const bad of [-1, 0.5, undefined, 1 << n, '2', NaN]) assert.equal(trace(g, bad).ok, false)
      // Each hint reaches the first incorrect mirror already touched by
      // the ray. Even fully inverted plates can be repaired in n turns.
      for (let i = 0; i < 1 << n; i++) {
        let mask = i,
          count = 0
        while (mask !== all[0] && count++ < n) {
          const ix = advice(g, mask)
          assert.ok(trace(g, mask).struck.includes(ix), name)
          mask ^= 1 << ix
        }
        assert.equal(mask, all[0])
        assert.equal(advice(g, mask), null)
      }
    }
  }
})

test('foundations are solid with a dry, open, reachable hand wheel on every shore', () => {
  for (const l of W.lamps) {
    const g = new Game(W)
    assert.equal(W.locate(l.x, l.z).realm.id, l.realm)
    const center = W.resolve(l.x + 0.1, l.z, 0.36)
    assert.ok(Math.hypot(center.x - l.x, center.z - l.z) > 1.3, l.name)
    near(g, l)
    const { x, z, y } = g.p
    const foot = W.resolve(x, z, 0.41)
    assert.ok(Math.hypot(foot.x - x, foot.z - z) < 0.001, l.name)
    assert.ok(y > W.terrain.waterLevel(x, z), l.name)
    assert.ok(g.post.near(l))
  }
})

test('remote, invented, incorrect, duplicate, onboard and downed signals cannot award XP', () => {
  const g = new Game(W),
    l = W.lamps[0],
    answer = solve(l.glass)
  const start = g.p.xp
  assert.equal(sendLight(g, l, answer).ok, false)
  near(g, l)
  assert.equal(sendLight(g, { ...l }, answer).ok, false)
  assert.equal(sendLight(g, l, l.glass.initial).ok, false)
  const hp = g.p.hp
  g.p.hp = 0
  assert.equal(sendLight(g, l, answer).ok, false)
  g.p.hp = hp
  g.s.onboard = {}
  assert.equal(sendLight(g, l, answer).ok, false)
  g.s.onboard = null
  assert.equal(g.p.xp, start)
  assert.equal(sendLight(g, l, answer).ok, true)
  assert.equal(sendLight(g, l, answer).ok, false)
  assert.equal(g.p.xp, start + 15)
  assert.equal(returnWithWatch(g, l, true).ok, false)
})

test('an imported lamp pin survives, follows the runner and clears only on its own signal', () => {
  let g = new Game(W)
  const [a, b] = W.lamps
  pin(g, b.id)
  const value = readJourney(writeJourney(g), W)
  assert.ok(value)
  g = new Game(W, value)
  near(g, a)
  sendLight(g, a, solve(a.glass))
  assert.equal(g.s.post.focus, b.id)
  assert.ok(g.s.waypoint.name.includes(b.name))
  near(g, b)
  sendLight(g, b, solve(b.glass))
  assert.deepEqual([g.s.waypoint, g.s.post.focus], [null, null])
  g.s.post.focus = 'lamp:missing:2'
  assert.equal(readJourney(writeJourney(g), W), null)
})

test('six complete lines pay once, in cash or a permanent local pass, without changing the charter', () => {
  for (const w of W.watches)
    for (const pay of ['purse', 'cart']) {
      const g = new Game(W)
      const before = g.p.coin
      near(g, W.posts[w.home])
      assert.equal(settleLine(g, w, pay).ok, false)
      for (const l of [...w.lamps].reverse()) {
        near(g, l)
        assert.ok(sendLight(g, l, solve(l.glass)).ok)
      }
      assert.deepEqual(lineState(g, w), { count: 3, next: null, paid: null })
      assert.equal(settleLine(g, w, pay).ok, false)
      const t = g.s.t,
        trip = returnWithWatch(g, w.lamps[0])
      assert.ok(trip.ok)
      assert.equal(g.s.t, t)
      assert.ok(returnWithWatch(g, w.lamps[0], true).ok)
      assert.equal(g.s.t, t + trip.time)
      assert.equal(W.locate(g.p.x, g.p.z).town.id, w.home)
      assert.equal(returnWithWatch(g, w.lamps[0], true).ok, false)
      near(g, W.posts[w.home])
      assert.equal(settleLine(g, w, 'bogus').ok, false)
      assert.equal(settleLine(g, w, pay).ok, true)
      assert.equal(settleLine(g, w, 'purse').ok, false)
      const g2 = new Game(W, readJourney(writeJourney(g), W))
      assert.equal(lineState(g2, w).paid, pay)
      assert.equal(g2.p.coin, before + (pay === 'purse' ? 48 : 0))
      assert.ok(residentTopics(g2, { town: w.home }).some((x) => x.answer === w.reply))
      for (const r of W.realms)
        for (const road of r.roads) {
          Object.assign(g2.p, W.spawnPoint(road.from, 'plaza'))
          const fare = g2.post.cart(road.to)
          assert.equal(fare.ok, true, road.to)
          assert.equal(fare.fare, r.id === w.realm && pay === 'cart' ? 0 : 4)
        }
      assert.equal(g2.s.quests.main_prologue.step, 0)
    }
})
