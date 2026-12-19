import assert from 'node:assert/strict'
import test from 'node:test'
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import { Controller } from '../src/sim/player.js'
import data from '../src/data/world.json' with { type: 'json' }
import story from '../src/data/chronicle.json' with { type: 'json' }

const W = new World(data, story)
const roads = W.realms.flatMap((r) => r.roads)
test('each overland route has a dry unblocked centre and a continuous grade outside both gates', () => {
  assert.equal(roads.length, 23)
  for (const { from, to, pts } of roads) {
    const townA = W.townById[from],
      townB = W.townById[to]
    const limit = to === 'caldera_watch' ? 0.71 : 0.57
    let walked = 0,
      previous
    for (let i = 1; i < pts.length; i++) {
      const [x, z] = pts[i - 1],
        [u, v] = pts[i]
      const len = Math.hypot(u - x, v - z)
      const steps = Math.ceil(len / 1.5)
      for (let j = 0; j < steps; j++) {
        const a = x + ((u - x) * j) / steps,
          b = z + ((v - z) * j) / steps
        if ([townA, townB].some((t) => Math.hypot(a - t.x, b - t.z) < t.R * 1.03)) continue
        const y = W.groundAt(a, b)
        const spot = `${from} to ${to} at ${Math.round(a)}, ${Math.round(b)}`
        assert.ok(y >= W.terrain.waterLevel(a, b) + 0.08, spot + ' under water')
        const free = W.resolve(a, b, 0.42)
        assert.ok(Math.hypot(a - free.x, b - free.z) < 0.02, spot + ' obstructed')
        if (previous) {
          const run = Math.hypot(a - previous.a, b - previous.b)
          const rise = Math.abs(y - previous.y)
          assert.ok(rise <= limit * run + 0.005, spot + ' grade ' + rise / run)
          walked += run
        }
        previous = { a, b, y }
      }
    }
    assert.ok(walked > 640, from + ' to ' + to)
  }
})

test('every road stop and all resources remain at dry ground level and reachable from a standing position', () => {
  for (const p of [...W.sites, ...W.lamps, ...W.nodes]) {
    assert.ok(Math.abs(W.groundAt(p.x, p.z) - p.y) < 0.02, p.id + ' below ground')
    assert.ok(p.y > W.terrain.waterLevel(p.x, p.z), p.id + ' flooded')
    let safe = false
    for (let n = 0; n < 16; n++) {
      const a = (Math.PI * n) / 8
      const q = W.resolve(p.x + 1.73 * Math.sin(a), p.z + 1.73 * Math.cos(a), 0.42)
      const y = W.groundAt(q.x, q.z)
      if (
        Math.hypot(q.x - p.x, q.z - p.z) < 2.6 &&
        Math.abs(y - p.y) < 1.7 &&
        y > W.terrain.waterLevel(q.x, q.z) &&
        W.terrain.slope(q.x, q.z) < 0.85
      ) {
        safe = true
        break
      }
    }
    assert.ok(safe, p.id + ' inaccessible')
  }
})
test('loading a pre-earthworks save on both sides of a pass keeps the runner safe without moving the next save', () => {
  let rise = 0,
    descent = 0
  for (const site of W.sites) {
    const { x, z, y } = site
    const old = W.terrain.sample(x, z, {}, true)
    if (Math.abs(old.h - y) < 55 || W.surfaceAt(x, z)) continue
    if (old.h - y > 0) descent++
    else rise++
    const s = new Game(W).s
    delete s.gradedRoads
    Object.assign(s.player, { x, z, y: old.h })
    const g = new Game(W, s)
    assert.ok(Math.abs(g.p.y - y) < 0.04, site.id)
    const hp = g.p.hp,
      body = new Controller(W, g)
    for (let j = 0; j < 120; j++) body.update(1 / 60, { x: 0, y: 0 }, { x: 0, z: 1 }, [])
    assert.equal(g.p.hp, hp)
    const next = new Game(W, structuredClone(g.s))
    assert.equal(next.p.y, g.p.y)
  }
  assert.ok(rise > 0 && descent > 0)
})
