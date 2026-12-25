import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import { flight, advance, poseAt, signalCourse } from '../src/sim/kite.js'
import { launchPoint, passages, markPassage } from '../src/sim/windwatch.js'
import { nextDeparture } from '../src/sim/routes.js'

const data = (name) => JSON.parse(readFileSync(new URL('../src/data/' + name + '.json', import.meta.url)))
const world = new World(data('world'), data('chronicle'))
const piers = Object.values(world.plans).flatMap((p) => p.surfaces.filter((s) => s.kind === 'pier'))

test('three distinct signals can be set at each of the seven working sea piers', () => {
  assert.equal(piers.length, 7)
  for (const pier of piers) {
    assert.equal(launchPoint(world, pier)?.owner, pier.owner)
    const f = flight(pier.owner)
    assert.equal(new Set(f.course.map((m) => m.join(','))).size, 3)
    for (let n = 0; n < 900 && f.index < 3; n++) advance(f, 1 / 60, 0, 0, true)
    assert.equal(f.index, 3, pier.owner)
    const progress = f.index
    for (let i = 0; i < 20; i++) advance(f, 0.05, -1, 1, true)
    assert.equal(f.index, progress)
  }
  const g = new Game(world)
  assert.equal(launchPoint(world, g.p)?.owner, 'wellcross')
  assert.equal(launchPoint(world, { ...g.p, y: g.p.y + 3 }), null)
  assert.equal(launchPoint(world, world.plans.wellcross.anchors.plaza), null)
})

test('a steady line needs a dwell, steering banks and the tether cannot stretch', () => {
  const f = flight('wellcross')
  const [a, b] = f.course[0]
  f.x = a
  f.y = b
  advance(f, 0.07, 0, 0, false)
  assert.equal(f.index, 0)
  assert.ok(f.hold > 0)
  for (let i = 0; i < 48; i++) advance(f, 1 / 60, 1, -1, false)
  assert.ok(f.bank < 0)
  assert.equal(f.hold, 0)
  for (let i = 0; i < 2400; i++) {
    advance(f, 1 / 60, Math.sin(i * 0.013), Math.sin(i * 0.025), false)
    const pose = poseAt(f)
    assert.ok(pose.y > 19 && pose.z > 0)
    assert.ok(Math.abs(Math.hypot(pose.x, pose.y, pose.z) - 52) < 1e-8)
    assert.ok(Math.abs(f.bank) <= 0.62)
    assert.ok(Math.abs(f.x) <= 1 && Math.abs(f.y) <= 1)
  }
})
test('the fixed flight clock agrees at 24, 30, 60, 90, 120 and 144 Hz', () => {
  const results = [24, 30, 60, 90, 120, 144].map((hz) => {
    const f = flight('wellcross')
    for (let i = 0; i < hz * 8; i++) advance(f, 1 / hz, i < hz * 2 ? -1 : 1, i < hz * 4 ? 1 : 0, i >= hz * 5)
    return [poseAt(f), f.tick, f.index, f.hold]
  })
  for (const r of results) {
    assert.equal(r[1], 480)
    assert.deepEqual(r, results[0])
  }
  assert.notDeepEqual(signalCourse('wellcross'), signalCourse('duneport'))
})

test('signals use live timetables, honor the seal gate and only set an explicit compass pin', () => {
  const game = new Game(world)
  const before = JSON.stringify(game.s)
  for (const pier of piers) {
    const routes = passages(game, pier.owner)
    assert.ok(routes.length > 0)
    for (const r of routes) {
      const next = nextDeparture(r.landing.route, pier.owner, game.s.t)
      assert.equal(r.ship, r.landing.route.ships[next.ship].name)
      assert.equal(r.departure, next.in)
    }
  }
  assert.equal(JSON.stringify(game.s), before)
  const list = passages(game, 'wellcross')
  const moot = list.find((x) => x.landing.route.id === 'moot_ferry')
  assert.ok(moot.locked)
  assert.equal(markPassage(game, 'wellcross', moot.landing.id), null)
  assert.equal(markPassage(game, 'wellcross', 'unknown'), null)
  assert.equal(JSON.stringify(game.s), before)
  const next = list.find((x) => !x.locked)
  assert.ok(markPassage(game, 'wellcross', next.landing.id))
  assert.equal(game.s.waypoint.x, next.landing.x)
  assert.equal(game.s.waypoint.z, next.landing.z)
  assert.equal(game.s.onboard, null)
  const after = JSON.parse(JSON.stringify(game.s)),
    state = JSON.parse(before)
  delete after.waypoint
  delete state.waypoint
  assert.deepEqual(after, state)
  game.s.flags.moot_open = true
  assert.ok(markPassage(game, 'wellcross', moot.landing.id))
})
