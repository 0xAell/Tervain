import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { World } from '../src/sim/world.js'
import { Game, readSave } from '../src/sim/game.js'
import { readJourney, writeJourney } from '../src/sim/folio.js'
import { locate } from '../src/sim/caravan.js'
import { mandate, deliver, postscript } from '../src/sim/letters.js'
import { LETTERS, VERDICTS } from '../src/data/letters.js'
import { HOUSES } from '../src/data/houses.js'
import { Bellhart } from '../src/view/bellhart.js'
import { pin } from '../src/ui/postbook.js'
import data from '../src/data/world.json' with { type: 'json' }
import story from '../src/data/chronicle.json' with { type: 'json' }

const W = new World(data, story)
function settle(g, id, flag) {
  g.s.quests[id] = { state: 'done', step: W.quests[id].steps.length, used: [], count: 0 }
  g.s.flags[flag] = true
}
function stand(g, c) {
  Object.assign(g.p, { x: c.x, y: c.y, z: c.z })
}

test('all 23 post roads carry a party that turns smoothly and keeps time across a save', () => {
  const names = new Set()
  assert.equal(W.trains.length, 23)
  let n = 0
  for (const r of W.mailRoutes) {
    const c = r.courier
    assert.ok(c.name && c.hart && c.greeting.includes(' '))
    names.add(c.name)
    names.add(c.hart)
    const zero = r.period - r.offset
    const p = structuredClone(locate(W, r, zero + 0.123))
    assert.equal(p.heading, c.to)
    locate(W, r, zero + r.period + 0.123)
    assert.ok(Math.hypot(p.x - c.x, p.z - c.z) < 0.000001)
    assert.ok(Math.abs(c.speed - p.speed) < 0.000001)
    const v = structuredClone(locate(W, r, zero + r.walk))
    assert.ok(v.speed < 1e-9)
    locate(W, r, zero + r.period / 2)
    assert.equal(c.heading, c.from)
    assert.ok(Math.abs(Math.cos(v.yaw - c.yaw) + 1) < 0.000001)
    assert.ok(Math.hypot(c.x - c.pack.x, c.z - c.pack.z) > 1.49)
    locate(W, r, zero + r.period)
    assert.ok(c.speed < 1e-9)
    assert.equal(c.heading, c.to)
    for (const back of [0, 1]) {
      const t0 = zero + (back * r.period) / 2
      for (let t = 0; t <= r.walk; t += 0.66) {
        locate(W, r, t0 + t)
        for (const actor of [c, c.pack]) {
          const { x, z, y } = actor
          const f = W.resolve(x, z, actor === c ? 0.38 : 0.54)
          if (Math.hypot(f.x - x, f.z - z) > 0.01) assert.fail(c.id + ' blocked at ' + x + ',' + z)
          if (y < W.terrain.sample(x, z).water - 0.002) assert.fail(c.id + ' underwater at ' + x + ',' + z)
          assert.ok(Number.isFinite(y))
          n++
        }
      }
    }
    locate(W, r, 0)
  }
  assert.equal(names.size, 46)
  assert.ok(n > 120000)
})
test('all six working coats share a gait and animate ears, pendants, panniers and ground contacts', () => {
  for (const realm of Object.keys(LETTERS)) {
    const a = new Bellhart(realm)
    const { joints, body } = a
    const other = new Bellhart(realm)
    assert.equal(body.geometry, other.body.geometry)
    assert.notEqual(a.joints.head, other.joints.head)
    let lift = 0,
      contacts = 0
    const foot = new Vector3()
    for (let i = 0; i < 115; i++) {
      a.animate(1 / 60, 1.7, 0, 0)
      a.root.updateMatrixWorld(true)
      for (const { foot: f } of a.legs) {
        f.getWorldPosition(foot)
        assert.ok(foot.y > 0.055 && foot.y < 0.302)
        if (foot.y < 0.124) contacts++
        lift = Math.max(lift, foot.y)
      }
    }
    assert.ok(lift > 0.194 && contacts > 200)
    assert.ok(joints.bell.rotation.x && joints.pannier0.rotation.z && joints.tail.rotation.y)
    for (let i = 0; i < 90; i++) a.animate(1 / 60, 0, 0.29, 1)
    assert.ok(joints.spine.rotation.x < -0.23 && joints.neck.rotation.y < -0.28)
    a.dispose()
    other.dispose()
  }
})

test('every ruling delivers exactly once, with regional prices or stock, and preserves its reply on export', () => {
  let n = 0
  for (const [realm, letter] of Object.entries(LETTERS)) {
    const opts = W.quests[letter.quest].steps.flatMap((step) => step.choice?.options || [])
    assert.deepEqual(new Set(opts.map((o) => o.flag)), new Set(Object.keys(letter.acts)))
    for (const { flag } of opts)
      for (const method of ['relay', 'hand']) {
        const g = new Game(W)
        const route = W.mailRoutes.find((r) => r.courier.realm === realm)
        const driver = locate(W, route, g.s.t)
        const [town, rule, , ,] = letter.acts[flag]
        const home = W.posts[town]
        const site = method === 'hand' ? home : driver
        stand(g, site)
        assert.equal(deliver(g, site).ok, false)
        settle(g, letter.quest, flag)
        const faction = W.townById[town].faction
        assert.ok(faction, town)
        const tx = g.post,
          here = mandate(g, realm)
        assert.ok(here?.request && here?.reply)
        assert.equal(here.town, town)
        assert.equal(home.realm, realm)
        const market = (t) => {
          const h = HOUSES[t.id]
          return [tx.price(t.id, h.supply), tx.price(t.id, h.demand), tx.stock(t.id)]
        }
        g.s.post.helped[town] = 'time'
        g.s.post.stock[town] = { day: tx.day, left: 5 }
        const before = W.towns.map(market)
        pin(g, site.id)
        assert.ok(readJourney(writeJourney(g), W))
        g.s.onboard = { route: 'deck' }
        assert.equal(deliver(g, site).ok, false)
        g.s.onboard = null
        const old = g.p.x
        g.p.x += 40
        assert.equal(deliver(g, site).ok, false)
        g.p.x = old
        assert.equal(deliver(g, { ...site }).ok, false)
        const prior = g.s.standing[faction]
        assert.equal(deliver(g, site).ok, true)
        assert.equal(g.s.standing[faction] - prior, method === 'relay' ? 0 : 3)
        assert.equal(tx.s.focus, null)
        assert.equal(g.s.waypoint, null)
        assert.equal(deliver(g, site).ok, false)
        assert.equal(tx.s.letters[realm], method)
        W.towns.forEach((t, i) => {
          const diff = market(t).map((v, k) => v - before[i][k])
          assert.deepEqual(
            diff,
            t.realm !== realm
              ? [0, 0, 0]
              : rule === 'buy'
                ? [-1, 0, 0]
                : rule === 'offer'
                  ? [0, 2, 0]
                  : [0, 0, 2],
            t.id + ': ' + flag,
          )
        })
        const restored = readJourney(writeJourney(g), W)
        assert.ok(restored, 'reload: ' + town + ': ' + flag)
        const resumed = new Game(W, restored)
        assert.equal(mandate(resumed, realm).reply, here.reply)
        resumed.s.t += 1440
        assert.equal(resumed.post.stock(town), rule === 'stock' ? 7 : 5)
        n++
      }
  }
  assert.equal(n, 26)
})

test('the six acknowledgements travel with the ending and two new pack loops', () => {
  for (const flag of Object.keys(VERDICTS)) {
    const g = new Game(W)
    g.s.post.bells = 6
    g.s.post.partner = 'wellcross'
    g.s.post.crew.wellcross = true
    settle(g, 'main_moot', flag)
    let n = 0
    for (const [realm, letter] of Object.entries(LETTERS)) {
      assert.equal(postscript(g), null)
      settle(g, letter.quest, Object.keys(letter.acts)[0])
      const post = W.posts[mandate(g, realm).town]
      stand(g, post)
      assert.ok(deliver(g, post).ok)
      assert.equal(g.post.capacity, 8 + Math.floor(++n / 3))
    }
    assert.equal(postscript(g), VERDICTS[flag])
    g.s.post.holds = Array.from({ length: 10 }, () => ({
      good: HOUSES.wellcross.supply,
      from: 'wellcross',
      cost: 1,
    }))
    const loaded = readJourney(writeJourney(g), W)
    assert.ok(loaded)
    assert.equal(postscript(new Game(W, loaded)), VERDICTS[flag])
    assert.equal(g.post.swap(null).ok, false)
    g.s.post.holds.push(g.s.post.holds[0])
    assert.equal(readJourney(writeJourney(g), W), null)
  }
})

test('legacy journeys have clean letter bags, stale pins and inconsistent receipts are refused', () => {
  const g = new Game(W)
  delete g.s.post.letters
  const old = readJourney(writeJourney(g), W)
  assert.ok(old)
  const fresh = new Game(W, old)
  assert.deepEqual(fresh.post.s.letters, {})
  const c = locate(W, W.mailRoutes[0], 0)
  stand(fresh, c)
  settle(fresh, 'main_wells', 'wells_free')
  fresh.tick(46)
  assert.equal(deliver(fresh, c).ok, false)
  fresh.s.post.focus = 'mail:non-existent'
  assert.equal(readJourney(writeJourney(fresh), W), null)
  fresh.s.post.focus = null
  for (const record of [
    { nowhere: 'hand' },
    { rillmarch: 'paper' },
    { ember: 'hand' },
    null,
    [],
    { rillmarch: {} },
    false,
  ]) {
    fresh.s.post.letters = record
    assert.equal(readSave(fresh.serialize(), W), null)
  }
})

test('pack hardware follows a different journey without changing the shared runner rig', async () => {
  const { Figure } = await import('../src/view/figures.js')
  const { receipts } = await import('../src/view/handloads.js')
  const a = new Figure({ outfit: 'runner' }),
    b = new Figure({ outfit: 'runner' })
  const letters = {}
  for (const key of Object.keys(LETTERS)) {
    letters[key] = 'hand'
    receipts(a, letters)
  }
  assert.equal(a.letterMask, 63)
  assert.equal(a.seals.parent, a.joints.bag)
  assert.equal(b.seals, undefined)
  const full = a.seals.geometry
  receipts(b, { ember: 'relay' })
  assert.notEqual(b.seals.geometry, full)
  receipts(b, letters)
  assert.equal(full, b.seals.geometry)
  receipts(a, {})
  assert.ok(!a.seals.visible && b.seals.visible)
  a.dispose()
  b.dispose()
})
