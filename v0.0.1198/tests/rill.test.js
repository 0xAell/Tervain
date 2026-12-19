import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { upperSluice } from '../src/view/sluice.js'
import { MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import { Controller } from '../src/sim/player.js'
import { Waters } from '../src/view/water.js'

const data = (name) => JSON.parse(readFileSync(new URL('../src/data/' + name + '.json', import.meta.url)))
const world = new World(data('world'), data('chronicle'))
const terrain = world.terrain
const river = world.realmById.rillmarch.river
const gate = world.objectById.rill_sluice

test('the fresh water seen from the bridge covers the same channel swimmers use', () => {
  const mesh = Waters.prototype.ribbon.call({}, river)
  const down = new Vector3(0, -1, 0)
  const ray = new Raycaster()
  let count = 0
  function check(x, z) {
    const water = terrain.waterLevel(x, z)
    if (water <= 0 || water - terrain.height(x, z) < 1.3) return
    ray.set(new Vector3(x, water + 5, z), down)
    const [hit] = ray.intersectObject(mesh)
    assert.ok(hit, 'Missing surface at ' + [x, z])
    assert.ok(Math.abs(hit.point.y - water) < 0.45, 'Mismatched swimming depth at ' + [x, z])
    count++
  }
  check(gate.x, gate.z)
  for (let i = 1; i < river.pts.length; i++) {
    const [x, z] = river.pts[i],
      [a, b] = river.pts[i - 1]
    const t = Math.atan2(x - a, z - b)
    for (const step of [-18, 0, 18])
      check((x + a) * 0.5 + step * Math.cos(t), (z + b) * 0.5 - step * Math.sin(t))
  }
  const [x, z] = river.pts[0],
    [a, b] = river.pts[1]
  const t = Math.atan2(x - a, z - b)
  check(x + Math.sin(t) * 10, z + Math.cos(t) * 10)
  assert.ok(count > 450)
})

test('both banks hold the surface in the hills and the mouth reaches sea level', () => {
  const L = river.pts.length
  for (let i = 0; i < L - 1; i++) {
    if (river.level[i] < 2.5) continue
    const [x, z] = river.pts[i],
      [a, b] = river.pts[Math.max(0, i - 1)],
      [c, d] = river.pts[i + 1]
    const t = Math.atan2(c - a, d - b)
    for (const sign of [-1, 1]) {
      const dist = sign * river.width * 1.87
      assert.ok(
        terrain.height(x + Math.cos(t) * dist, z - Math.sin(t) * dist) > river.level[i] + 0.1,
        'low bank ' + i + ' ' + sign,
      )
    }
  }
  assert.equal(river.level.at(-1), 0)
})

test('a new arrival can walk from either bank to the ledger without swimming or jumping', () => {
  const { yaw, deck, point } = world.sluice
  assert.equal(gate.y, deck)
  for (const side of [-1, 1]) {
    const game = new Game(world)
    const ctl = new Controller(world, game)
    const fwd = { x: -side * Math.cos(yaw), z: side * Math.sin(yaw) }
    const p = game.p
    const start = point(side * 73, 3)
    Object.assign(p, start, { y: world.terrain.height(start.x, start.z), yaw: 0 })
    for (let frame = 0; frame < 1000; frame++) {
      const y = p.y
      ctl.update(1 / 60, { x: 0, y: 1 }, fwd, [])
      assert.equal(ctl.swimming, false, 'in water from ' + side + ' at ' + frame)
      assert.ok(Math.abs(y - p.y) < 0.67, 'unsafe step')
      if (Math.hypot(p.x - gate.x, p.z - gate.z) < 3.2) break
    }
    assert.ok(Math.hypot(p.x - gate.x, p.z - gate.z) < 3.2, 'within reach of the ledger')
    assert.ok(Math.abs(p.y - deck) < 0.05)
    assert.ok(world.terrain.waterLevel(p.x, p.z) < p.y)
  }
})

test('the shutter follows the water ruling even with a cracked mill hub, and takes up the chain smoothly', () => {
  const game = new Game(world)
  const material = new MeshBasicMaterial()
  const house = upperSluice(world.sluice, { solid: material, glow: material }, terrain)
  const shutter = house.getObjectByName('shutter')
  const wheel = house.getObjectByName('pinion')
  for (const part of [shutter, wheel]) {
    assert.ok(part.children[0].geometry.getAttribute('position').count > 120)
  }
  const update = (t) => house.userData.updateSluice(game, t)
  game.s.flags.wells_turn = true
  game.s.t = 60 * 5.5
  update(0)
  assert.equal(shutter.position.y, 0)
  assert.equal(game.post.mill().hasWater, false)
  game.s.t += 1440 * 2 + 60 * 7
  assert.equal(game.post.mill().hasWater, true)
  assert.equal(game.post.mill().running, false)
  const before = JSON.stringify(game.s)
  update(0.25)
  const partly = shutter.position.y
  assert.ok(partly > 0 && partly < 1)
  assert.ok(wheel.rotation.z < 0)
  update(1.68)
  const lifted = shutter.position.y
  assert.ok(lifted > 3.5)
  assert.equal(JSON.stringify(game.s), before)
  game.s.t = 60 * 5.5
  update(2.1)
  assert.ok(shutter.position.y < lifted && shutter.position.y > partly)
  update(4.5)
  assert.equal(shutter.position.y, 0)
  delete game.s.flags.wells_turn
  game.s.flags.wells_free = true
  game.s.quests.side_mill_wheel = { state: 'done' }
  update(10)
  assert.equal(shutter.position.y, lifted)
  assert.equal(game.post.mill().running, true)
  house.traverse((o) => o.geometry?.dispose())
  material.dispose()
})

test('arrivals saved where the riverworks now stand resume on the deck with the ruling intact', () => {
  const { deck, point } = world.sluice
  for (const [u, v] of [
    [0, 0],
    [-21, 3],
    [19, 4.8],
    [0, -0.82],
  ]) {
    const previous = new Game(world)
    const spot = point(u, v)
    const h = world.terrain.waterLevel(spot.x, spot.z) - 1.25
    Object.assign(previous.p, spot, { y: h, coin: 123 })
    previous.s.flags.wells_kept = true
    const restored = new Game(world, JSON.parse(JSON.stringify(previous.s)))
    const ideal = point(u, 3)
    assert.ok(Math.hypot(restored.p.x - ideal.x, restored.p.z - ideal.z) < 0.01)
    assert.equal(restored.p.y, deck)
    assert.equal(restored.p.coin, 123)
    assert.equal(restored.s.flags.wells_kept, true)
    const controller = new Controller(world, restored)
    controller.update(1 / 60, { x: 0, y: 0 }, { x: 0, z: 1 }, [])
    assert.equal(controller.swimming, false)
    assert.equal(restored.p.y, deck)
  }
  const g = new Game(world)
  for (const [u, v] of [
    [0, 9],
    [36, 12],
    [0, -5],
    [-60, 0],
  ]) {
    const loc = point(u, v)
    Object.assign(g.p, loc, { y: terrain.waterLevel(loc.x, loc.z) - 1.25 })
    assert.deepEqual(new Game(world, structuredClone(g.s)).p, g.p)
  }
  Object.assign(g.p, point(0, 2.3), { y: deck })
  assert.deepEqual(new Game(world, structuredClone(g.s)).p, g.p)
})

test('raising the bank leaves the original ore seams in place and each plant and mineral on the ground', () => {
  const reference = [
    [5, -8087.371259792394, -429.1139557964059],
    [21, -6766.9314118421835, 249.77825501417533],
  ]
  for (const [i, x, z] of reference) {
    const site = world.nodeById['ore:rillmarch:' + i]
    assert.ok(Math.hypot(x - site.x, z - site.z) < 0.001, 'changed ore site ' + i)
  }
  for (const node of world.nodes) {
    assert.ok(Math.abs(terrain.height(node.x, node.z) - node.y) < 0.001, 'incorrect grounding for ' + node.id)
  }
})
