import test from 'node:test'
import assert from 'node:assert/strict'
import { Object3D, Scene } from 'three'
import { Towns } from '../src/view/towns.js'
import { Land } from '../src/view/land.js'

// At a quadtree split the old parent must cover *all* four children until
// the last is ready, even if the cache reaches its eviction threshold.
function terrain() {
  const land = new Land({ data: { bounds: [0, 0, 4096, 4096] } }, new Scene())
  const disposed = new Set()
  land.build = (t) => {
    const mesh = new Object3D()
    mesh.geometry = { dispose: () => disposed.add(t.key) }
    t.mesh = mesh
  }
  return { land, disposed }
}

test('late in a session, a partially built sibling group survives cache pressure', () => {
  const { land, disposed } = terrain()
  land.frame = 9000
  const parent = land.tile(0, 0, 0)
  land.build(parent)
  for (let i = 0; i < 1100; i++) land.build(land.tile(6, i % 64, Math.floor(i / 64)))
  const want = [
    [1, 0, 0, 0],
    [1, 0, 1, 0],
    [1, 1, 0, 0],
    [1, 1, 1, 0],
  ]
  land.wanted = () => want
  const ready = want.slice(0, 3).map((x) => land.tile(...x))
  for (const tile of ready) land.build(tile)
  land.update({}, 0)
  assert.deepEqual(land.group.children, [parent.mesh])
  for (const tile of ready) {
    assert.ok(!disposed.has(tile.key), 'discarded an occluded tile that was still requested')
    assert.equal(land.cache.get(tile.key), tile)
  }
  land.update({}, Infinity)
  assert.equal(land.group.children.length, 4)
  for (const tile of ready) assert.equal(tile.mesh.parent, land.group)
  assert.ok(disposed.size > 0)
})

test('rapid crossings keep active leaves and release older hidden meshes', () => {
  const { land, disposed } = terrain()
  for (let n = 0; n < 12; n++) {
    const want = Array.from({ length: 400 }, (_, i) => [6, i % 64, n * 7 + Math.floor(i / 64), 0])
    land.wanted = () => want
    land.update({}, Infinity)
    assert.equal(land.group.children.length, 400)
    assert.ok(land.cache.size <= 900, 'inactive regions accumulate ' + land.cache.size + ' tiles')
    for (const [l, i, j] of want) assert.ok(!disposed.has([l, i, j].join(':')))
  }
  assert.ok(disposed.size >= 3900)
})

test('a tile samples each point only once while keeping its gradients and material marks', () => {
  const sampled = new Set()
  const terrain = {
    sample(x, z, out = {}) {
      const key = [x, z].join(':')
      assert.ok(!sampled.has(key), 'sampled twice at ' + key)
      sampled.add(key)
      return Object.assign(out, {
        h: 20 + x / 4 - z / 8,
        road: x / 64,
        yard: 0,
        pave: 0,
        forest: 0,
        glow: z / 64,
        water: 0,
        biome: 0,
      })
    },
  }
  const land = new Land({ terrain, data: { bounds: [0, 0, 4096, 4096] } }, new Scene())
  const tile = land.tile(6, 0, 0)
  land.build(tile)
  const { position, normal, aRoad, aGlow } = tile.mesh.geometry.attributes
  assert.equal(sampled.size, 35 * 35)
  for (const k of [0, 1, 32, 334, 1088]) {
    const x = position.getX(k) + 32
    const z = position.getZ(k) + 32
    assert.equal(position.getY(k), 20 + x / 4 - z / 8)
    assert.equal(aRoad.getX(k), Math.fround((x / 64) * 0.92))
    assert.equal(aGlow.getX(k), z / 64)
    assert.equal(normal.getX(k) / normal.getY(k), -0.25)
    assert.equal(normal.getZ(k) / normal.getY(k), 0.125)
  }
})

test('an incoming distant town is prepared in slices and a crossing can finish it in one go', () => {
  const coast = { id: 'landing', x: 0, z: 0 }
  const inland = { id: 'spinners', x: 3500, z: 0 }
  const towns = Object.create(Towns.prototype)
  towns.world = { towns: [inland, coast] }
  towns.built = {}
  const calls = []
  towns.buildTown = function* (town) {
    calls.push(town.id)
    yield
    calls.push(town.id + '-wall')
    yield
    return { name: town.id }
  }
  towns.prepare({ x: 0, z: 0 }, 0)
  assert.equal(towns.built.landing.name, coast.id)
  assert.ok(!towns.built.spinners)
  assert.deepEqual(calls, ['landing', 'landing-wall', 'spinners'])
  towns.prepare({ x: 0, z: 0 }, 0)
  assert.equal(calls.at(-1), 'spinners-wall')
  assert.ok(!towns.built.spinners)
  towns.prepare({ x: 3500, z: 0 }, 0)
  assert.equal(towns.built.spinners.name, inland.id)
  towns.prepare({ x: 0, z: 0 }, Infinity)
  assert.deepEqual(calls, ['landing', 'landing-wall', 'spinners', 'spinners-wall'])
})
