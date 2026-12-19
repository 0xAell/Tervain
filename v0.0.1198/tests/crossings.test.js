import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../src/data/world.json' with { type: 'json' }
import story from '../src/data/chronicle.json' with { type: 'json' }
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import { Controller } from '../src/sim/player.js'
import { atBridge, rescuePoint } from '../src/sim/crossings.js'
import { buildCrossing } from '../src/view/crossings.js'

const W = new World(data, story)
function arrive(c, u, v) {
  const g = new Game(W),
    runner = new Controller(W, g)
  Object.assign(g.p, atBridge(c, u, v))
  g.p.y = W.groundAt(g.p.x, g.p.z)
  return { g, runner }
}
test('all three river bridges carry a runner bank to bank in both directions at 20 and 60 Hz', () => {
  assert.equal(W.crossings.length, 3)
  for (const c of W.crossings)
    for (const u of [-1.45, 0, 1.45])
      for (const dir of [-1, 1])
        for (const fps of [20, 60]) {
          const { g, runner } = arrive(c, u, dir > 0 ? c.low - 2 : c.high + 2)
          const fwd = { x: dir * c.axisX, z: dir * c.axisZ }
          const tag = `${c.style} ${u} ${dir} ${fps}Hz`
          let passed = false
          for (let i = 0; i < fps * 65; i++) {
            const y = g.p.y
            runner.update(1 / fps, { x: 0, y: 1, sprint: true }, fwd, [])
            const v = (g.p.x - c.x) * c.axisX + (g.p.z - c.z) * c.axisZ
            assert.ok(
              !runner.swimming && Math.abs(g.p.y - y) < 0.53,
              `${tag} falls at ${v}${runner.swimming ? ' in water' : ''}`,
            )
            if (dir > 0 ? v > c.high + 1 : v < c.low - 1) {
              passed = true
              break
            }
          }
          assert.ok(passed, `${tag} blocked near ${g.p.x} ${g.p.z}`)
        }
})
test('railings protect walkers in the arches and on both sloping approaches', () => {
  for (const c of W.crossings)
    for (const v of [c.low + 7, 0, c.high - 7])
      for (const side of [-1, 1]) {
        const { g, runner } = arrive(c, 0, v)
        for (let i = 0; i < 30; i++)
          runner.update(1 / 60, { x: 0, y: 1, sprint: true }, { x: side * c.axisZ, z: -side * c.axisX }, [])
        const u = (g.p.x - c.x) * c.axisZ - (g.p.z - c.z) * c.axisX
        assert.ok(side * u >= 1.9 && Math.abs(u) <= c.hw - 0.74, `${c.name} ${v} ${side} ${u}`)
      }
})
test('every rescue ladder returns a swimmer to a dry, walkable landing', () => {
  for (const c of W.crossings) {
    assert.ok(c.ladders.length >= 2)
    for (const rope of c.ladders) {
      const { g, runner } = arrive(c, rope.side * 3.1, rope.v)
      runner.swimming = true
      runner.grounded = false
      g.p.y = W.terrain.waterLevel(g.p.x, g.p.z) - 1.25
      assert.equal(rescuePoint(W, g.p)?.id, rope.id, `${rope.id} ${rope.y - g.p.y} high`)
      assert.ok(runner.climbLine(), rope.id)
      assert.equal(runner.swimming, false)
      const p = g.p,
        free = W.resolve(p.x, p.z, 0.42)
      assert.ok(Math.hypot(p.x - free.x, p.z - free.z) < 0.001, rope.id)
      assert.ok(Math.abs(W.groundAt(p.x, p.z) - p.y) < 0.03, rope.id)
    }
  }
})
test('each gateway has a finite painted mesh and is batched into a handful of draws', () => {
  for (const c of W.crossings) {
    const lights = []
    const root = buildCrossing(c, { solid: {}, craft: {}, glow: {}, cloth: {} }, lights)
    assert.equal(root.name, c.name)
    assert.ok(lights.length > 4)
    assert.ok(root.children.length <= 6)
    for (const key of ['solid', 'craft', 'glow', 'cloth']) assert.ok(root.getObjectByName(key))
    for (const mesh of root.children) {
      const geo = mesh.geometry
      assert.ok(geo.attributes.position.array.every(Number.isFinite))
      geo.dispose()
    }
  }
})
