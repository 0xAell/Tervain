import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { World } from '../src/sim/world.js'
import { arrivals, Approach } from '../src/sim/approach.js'

const data = (name) => JSON.parse(readFileSync(new URL('../src/data/' + name + '.json', import.meta.url)))
const world = new World(data('world'), data('chronicle'))
const cast = world.npcs.filter((n) => !n.captain)

test('all 47 anchors have three clear and distinct walks at six frame rates', () => {
  assert.equal(cast.length, 47)
  for (const n of cast) {
    const options = arrivals(world, n)
    assert.equal(options.length, 3, n.name)
    for (const [i, a] of options.entries()) {
      const label = n.id + ' ' + i
      for (const b of options.slice(i + 1))
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 2, label + ' separate starts')
      assert.ok(a.distance >= 5 && a.distance <= 13, label + ' approach length ' + a.distance)
      let ticks
      for (const hz of [24, 30, 60, 90, 120, 144]) {
        const leg = new Approach(world, n, a)
        assert(!leg.ready)
        for (let i = 0; i < 4 * hz && !leg.ready; i++) leg.advance(1 / hz, { x: 0, y: 1 })
        assert.ok(leg.ready, label + ' reaches ' + n.id + ' at ' + hz + ' Hz, remaining ' + leg.distance)
        assert.equal(leg.body.swimming, false)
        assert.equal(leg.body.grounded, true)
        assert.ok(leg.distance >= 1.6 && leg.distance <= 2.1)
        assert.equal(leg.ticks, ticks ?? leg.ticks)
        ticks = leg.ticks
      }
    }
  }
})

test('a detour, a retry and assist leave the authored approach intact', () => {
  const n = world.npcById.odo_fenn,
    at = arrivals(world, n)[0],
    snapshot = { ...at }
  const leg = new Approach(world, n, at)
  leg.advance(0.1, { x: 1, y: 0 })
  const p = leg.game.p
  assert.ok(Math.hypot(p.x - at.x, p.z - at.z) > 0.2)
  for (let i = 0; i < 80 && !leg.ready; i++) leg.advance(0.05, { x: 0, y: 0, assist: true })
  assert(leg.ready)
  const end = { ...p }
  leg.advance(1, { x: 1, y: 1 })
  assert.deepEqual(leg.game.p, end)
  leg.reset()
  assert.equal(leg.ticks, 0)
  assert(!leg.ready)
  assert.equal(leg.game.p.x, at.x)
  assert.equal(leg.game.p.z, at.z)
  assert.deepEqual(at, snapshot)
})

test('a player can turn back from both edges of a staged walk', () => {
  const n = world.npcById.odo_fenn,
    a = arrivals(world, n)[0]
  for (const sign of [-1, 1]) {
    const leg = new Approach(world, n, a)
    for (let i = 0; i < 40; i++) leg.advance(0.1, { x: sign, y: -1 })
    const p = leg.game.p
    assert(Math.hypot(p.x - a.x, p.z - a.z) < 3.2)
    for (let i = 0; i < 60 && !leg.ready; i++) leg.advance(0.1, { x: 0, y: 0, assist: true })
    assert(leg.ready)
  }
})

test('fixed framing fits both marks on a phone and desktop and never follows the walker', async () => {
  const { PerspectiveCamera, Vector3 } = await import('three')
  const { frameWalk } = await import('../src/ui/trail-play.js')
  for (const n of cast)
    for (const a of arrivals(world, n)) {
      const leg = new Approach(world, n, a)
      for (const aspect of [0.42, 0.6, 1.7, 3.6]) {
        const camera = new PerspectiveCamera(51, aspect, 0.25, 800)
        const look = () => {
          frameWalk(camera, leg)
          camera.updateMatrixWorld()
          return [...camera.matrixWorld.elements]
        }
        leg.reset()
        const fixed = look()
        for (const [x, y, z] of [
          [n.x, n.y + 2.46, n.z],
          [a.x, a.y, a.z],
          [n.x, n.y, n.z],
        ]) {
          const v = new Vector3(x, y, z).project(camera)
          assert.ok(
            Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.86 && Math.abs(v.z) < 1,
            n.name + ' at ' + aspect + ' ' + v.toArray(),
          )
        }
        leg.advance(0.1, { x: 1, y: 1 })
        assert.deepEqual(look(), fixed)
      }
    }
})
