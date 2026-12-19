import { test } from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import { Controller } from '../src/sim/player.js'
import { guide, routeBetween } from '../src/sim/itinerary.js'
import data from '../src/data/world.json' with { type: 'json' }
import chronicle from '../src/data/chronicle.json' with { type: 'json' }

const W = new World(data, chronicle)
test('all ordered settlement pairs have a continuous route, subject to charter access', () => {
  const g = new Game(W)
  for (const a of W.towns)
    for (const b of W.towns) {
      const legs = routeBetween(W, a.id, b.id, { moot_open: true })
      let at = a.id
      for (const leg of legs) {
        assert.equal(leg.from, at)
        at = leg.to
      }
      assert.equal(at, b.id)
      const restricted = routeBetween(W, a.id, b.id, {})
      if (a.id !== b.id && (a.realm === 'moot' || b.realm === 'moot')) assert.equal(restricted, null)
      else assert.ok(restricted)
    }
  const highwind = guide(g, W.posts.aerie)
  assert.equal(highwind.point.route.id, 'highwind')
  assert.match(highwind.heading, /Barge to Aerie/)
  assert.ok(guide(g, W.posts.moot_harbor).locked)
  assert.equal(guide(g, W.posts.hoarhaven).point.route.id, 'northern_packet')
  assert.equal(guide(g, W.posts.wellcross).point, W.posts.wellcross)
})

test('all 18 gangways identify the correct harbour and allow a timed round trip on real decks', () => {
  assert.equal(W.network.landings.length, 18)
  for (const l of W.network.landings) {
    const g = new Game(W)
    const ctl = new Controller(W, g),
      r = l.route
    const still = { x: 0, y: 0, sprint: false, walk: false },
      fwd = { x: 0, z: 1 }
    const wait = (town) => {
      let k = 0
      for (; k <= r.cycle + 2; k++) {
        const v = W.vessel(r.id, g.s.t, {}, 0)
        if (v.at === town && v.departsIn > 2) break
        g.tick(1)
      }
      assert.ok(k <= r.cycle + 2, l.id)
    }
    const stand = () => ctl.update(0.016, still, fwd, ctl.vesselPoses(g.s.t))
    assert.equal(W.locate(l.x, l.z).town?.id, l.from)
    assert.equal(W.surfaceAt(l.x, l.z)?.kind, l.kind === 'sea' ? 'pier' : 'stage')
    wait(l.from)
    assert.ok(!ctl.cross(l), 'Do not board from afar')
    Object.assign(g.p, { x: l.x, z: l.z, y: l.y })
    if (r.requires) {
      assert.ok(!ctl.cross(l), 'Seals required for assisted boarding')
      g.s.flags[r.requires] = true
    }
    assert.ok(ctl.cross(l), l.id)
    stand()
    assert.equal(g.s.onboard.route, r.id)
    g.tick(r.dwell + 5)
    stand()
    assert.ok(!ctl.cross(l), 'Cannot disembark in transit')
    const opposite = W.network.landings.find((d) => d.route === r && d.from === l.to)
    wait(l.to)
    stand()
    assert.ok(ctl.cross(opposite))
    stand()
    assert.equal(g.s.onboard, null, 'Disembark onto a stable surface at ' + l.id)
    assert.equal(W.locate(g.p.x, g.p.z).town.id, l.to)
    assert.ok(!ctl.swimming)
    assert.ok(ctl.cross(opposite))
    wait(l.from)
    stand()
    assert.ok(ctl.cross(l))
    stand()
    assert.equal(g.s.onboard, null)
    assert.equal(W.locate(g.p.x, g.p.z).town.id, l.from)
  }
})

test('all eighteen boarding ramps still work on foot without the assisted step', () => {
  for (const l of W.network.landings) {
    const g = new Game(W),
      ctl = new Controller(W, g)
    const r = l.route
    if (r.requires) g.s.flags[r.requires] = true
    while (g.s.t <= r.cycle + 2) {
      const vessel = W.vessel(r.id, g.s.t, {}, 0)
      if (vessel.at === l.from && vessel.departsIn > 2) break
      g.s.t += 1
    }
    assert.ok(g.s.t <= r.cycle + 2, l.id)
    Object.assign(g.p, { x: l.x, y: l.y, z: l.z })
    const poses = ctl.vesselPoses(g.s.t)
    const dx = l.gangway.x - l.x,
      dz = l.gangway.z - l.z,
      d = Math.hypot(dx, dz)
    for (let i = 0; i < 45 && !g.s.onboard; i++)
      ctl.update(1 / 60, { x: 0, y: 1 }, { x: dx / d, z: dz / d }, poses)
    assert.equal(g.s.onboard?.route, r.id, l.id)
  }
})

// Mirage Wells and Duneport are almost equidistant from the archive.
// Do not send a runner several kilometres away for a 30 m saving.
test('the archive is on foot from Mirage Wells, with a ship still offered from the far shore', () => {
  const g = new Game(W),
    coffer = W.objectById.archive_chest
  Object.assign(g.p, W.spawnPoint('mirage_wells'))
  const a = guide(g, coffer)
  assert.equal(a.point, coffer)
  assert.deepEqual(a.legs, [])
  assert.doesNotMatch(a.heading, /Duneport/)
  Object.assign(g.p, W.spawnPoint('stiltwater'))
  assert.equal(guide(g, coffer).legs[0].kind, 'sea')
})
